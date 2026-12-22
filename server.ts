import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  charNgramCosineSimilarity,
  computeHybridScore,
  cosineSimilarity,
  evaluateDataset,
  getDistanceBetweenLocationsKm,
  jobPostingToText,
  languageCodeToName,
  workerProfileToText,
} from './shared/math.ts';
import { REPORTED_RESEARCH_BENCHMARKS } from './shared/syntheticData.ts';
import type {
  ApplicationRecord,
  ApplicationStatus,
  EmployerProfile,
  JobPosting,
  MatchingEngine,
  NotificationPreferencesRecord,
  PushSubscriptionRecord,
  RankedJob,
  SystemStatus,
  UserRecord,
  WorkerProfile,
} from './shared/types.ts';
import { isRecentlyPosted } from './shared/notifications.ts';
import {
  hashPassword,
  optionalAuth,
  requireAuth,
  requireRole,
  signToken,
  toSafeUser,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import {
  config,
  hasEmbeddingEndpoint,
  hasGeminiKey,
  hasOpenAiKey,
  hasVapidKeys,
  hasWhisperEndpoint,
} from './server/config.ts';
import {
  extractWorkerProfile,
  fetchMultilingualE5Embeddings,
  generateSpeechWav,
  getActiveProviders,
  transcribeAudio,
} from './server/services/ai.ts';
import {
  computeWorkerToJobDistanceKm,
  dispatchApplicationStatusNotification,
  dispatchJobNotifications,
  emitNotificationEvent,
  emitUnreadCount,
  registerNotificationStream,
} from './server/services/notifications.ts';
import { store } from './server/store.ts';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic security headers (do not set X-Frame-Options because AI Studio renders in an iframe)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '15mb' }));

// Simple fixed-window rate limiter for auth and AI routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const current = rateBuckets.get(key);
    if (!current || now > current.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (current.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    current.count += 1;
    next();
  };
}

function getValidatedMode(req: Request): 'demo' | 'live' {
  const header = String(req.headers['x-kaam-mode'] || req.query.mode || '').toLowerCase();
  if (header === 'live') return 'live';
  if (header === 'demo' && config.demoModeEnv) return 'demo';
  return config.demoModeEnv ? 'demo' : 'live';
}

// ---------- System Status & Health ----------
app.get('/api/status', (req: Request, res: Response) => {
  const active = getActiveProviders();
  const status: SystemStatus = {
    mode: getValidatedMode(req),
    demoModeAllowed: config.demoModeEnv,
    storage: store.engine,
    providers: {
      asr: { active: active.asr, configured: { whisper: hasWhisperEndpoint(), gemini: hasGeminiKey() } },
      extraction: { active: active.extraction, configured: { gemini: hasGeminiKey(), openai: hasOpenAiKey() } },
      embedding: { active: active.embedding, configured: { e5: hasEmbeddingEndpoint(), geminiEmbedding: false } },
      tts: { active: active.tts, configured: { gemini: hasGeminiKey() } },
    },
    rankingWeights: store.getRankingWeights(),
    adminClaimed: store.isAdminClaimed(),
    adminEnvConfigured: Boolean(config.adminPasscode),
    datasetNote:
      store.engine === 'local-demo-store'
        ? 'Using local demonstration store seeded deterministically with seed 42 (300 synthetic workers, 300 synthetic jobs).'
        : 'Connected to MongoDB Atlas.',
  };
  res.json(status);
});

// ---------- Authentication Routes ----------
const RegisterSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(6).max(128),
  name: z.string().min(2).max(80),
  role: z.enum(['worker', 'employer']), // Admin CANNOT self-register
  preferredLanguage: z.enum(['en', 'hi', 'te']).default('en'),
  companyName: z.string().max(100).optional(),
  location: z.string().max(60).optional(),
});

app.post('/api/auth/register', rateLimit(20, 60_000), async (req: Request, res: Response) => {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }
  const { email, password, name, role, preferredLanguage, companyName, location } = parsed.data;
  if (store.findUserByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const now = new Date().toISOString();
  const user: UserRecord = {
    id: `usr-${crypto.randomUUID()}`,
    email: email.trim().toLowerCase(),
    name: name.trim(),
    role,
    preferredLanguage,
    passwordHash: hashPassword(password),
    verified: role === 'worker',
    isSynthetic: false,
    createdAt: now,
    updatedAt: now,
  };
  await store.upsertUser(user);

  if (role === 'worker') {
    const profile: WorkerProfile = {
      id: `wrk-${crypto.randomUUID()}`,
      userId: user.id,
      name: user.name,
      occupation: null,
      skills: [],
      experience_years: null,
      location: location || null,
      wage_expectation: null,
      language: languageCodeToName(preferredLanguage),
      isSynthetic: false,
      createdAt: now,
      updatedAt: now,
    };
    await store.upsertWorkerProfile(profile);
  } else {
    const emp: EmployerProfile = {
      id: `emp-${crypto.randomUUID()}`,
      userId: user.id,
      companyName: (companyName || `${user.name} Enterprises`).trim(),
      contactPerson: user.name,
      phone: '',
      location: location || 'Madhapur',
      industry: 'General Services',
      verified: false,
      description: '',
      isSynthetic: false,
      createdAt: now,
      updatedAt: now,
    };
    await store.upsertEmployer(emp);
  }

  await store.addNotification({
    userId: user.id,
    title: 'Welcome to Kaam Saathi',
    message:
      role === 'worker'
        ? 'Complete your voice profile to receive personalized job recommendations.'
        : 'Your employer profile is created. Post your first job vacancy anytime.',
    type: 'system',
  });

  const token = signToken(user);
  res.status(201).json({ token, user: toSafeUser(user) });
});

const LoginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(128),
});

app.post('/api/auth/login', rateLimit(30, 60_000), async (req: Request, res: Response) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const user = store.findUserByEmail(parsed.data.email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signToken(user);
  res.json({ token, user: toSafeUser(user) });
});

// Admin claim & login (admin cannot self-register via public register)
app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
  res.json({
    envConfigured: Boolean(config.adminPasscode),
    claimed: store.isAdminClaimed(),
  });
});

const AdminClaimSchema = z.object({
  passcode: z.string().min(8).max(128),
});

app.post('/api/auth/claim-admin', rateLimit(10, 60_000), async (req: Request, res: Response) => {
  if (config.adminPasscode) {
    res.status(403).json({ error: 'ADMIN_PASSCODE is configured on the server. Please use Admin Sign In.' });
    return;
  }
  if (store.isAdminClaimed()) {
    res.status(409).json({ error: 'Admin password has already been claimed.' });
    return;
  }
  const parsed = AdminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Admin password must be at least 8 characters long.' });
    return;
  }
  const ok = await store.setAdminClaimHash(hashPassword(parsed.data.passcode));
  if (!ok) {
    res.status(409).json({ error: 'Admin password was already claimed.' });
    return;
  }
  const adminUser: UserRecord = {
    id: 'usr-admin-root',
    email: 'admin@kaamsaathi.local',
    name: 'Platform Administrator',
    role: 'admin',
    preferredLanguage: 'en',
    passwordHash: '',
    verified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const token = signToken(adminUser);
  res.status(201).json({ token, user: toSafeUser(adminUser) });
});

app.post('/api/auth/admin-login', rateLimit(15, 60_000), (req: Request, res: Response) => {
  const parsed = AdminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid admin passcode.' });
    return;
  }
  const supplied = parsed.data.passcode;
  let valid = false;
  if (config.adminPasscode) {
    const a = Buffer.from(supplied);
    const b = Buffer.from(config.adminPasscode);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else {
    const claimHash = store.getAdminClaimHash();
    if (!claimHash) {
      res.status(400).json({ error: 'Admin password is not set yet. Claim it first.' });
      return;
    }
    valid = verifyPassword(supplied, claimHash);
  }
  if (!valid) {
    res.status(401).json({ error: 'Incorrect admin passcode.' });
    return;
  }
  const adminUser: UserRecord = {
    id: 'usr-admin-root',
    email: 'admin@kaamsaathi.local',
    name: 'Platform Administrator',
    role: 'admin',
    preferredLanguage: 'en',
    passwordHash: '',
    verified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  res.json({ token: signToken(adminUser), user: toSafeUser(adminUser) });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.user?.role === 'admin') {
    res.json({
      user: {
        id: req.user.sub,
        email: req.user.email,
        name: req.user.name,
        role: 'admin',
        preferredLanguage: 'en',
        verified: true,
        createdAt: new Date().toISOString(),
      },
      profile: null,
      employer: null,
    });
    return;
  }
  const user = store.findUserById(req.user!.sub);
  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  res.json({
    user: toSafeUser(user),
    profile: user.role === 'worker' ? store.findWorkerProfileByUserId(user.id) ?? null : null,
    employer: user.role === 'employer' ? store.findEmployerByUserId(user.id) ?? null : null,
  });
});

app.delete('/api/auth/account', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (req.user!.role === 'admin') {
    res.status(400).json({ error: 'Admin account cannot be self-deleted here.' });
    return;
  }
  await store.deleteUserData(req.user!.sub);
  res.json({ deleted: true });
});

// ---------- AI Voice Transcription, Profile Extraction & TTS ----------
const TranscribeSchema = z.object({
  audioBase64: z.string().min(10).max(14_000_000),
  mimeType: z.string().min(3).max(60).default('audio/webm'),
  language: z.enum(['en', 'hi', 'te']).default('en'),
  preferredProvider: z.enum(['auto', 'whisper', 'gemini']).default('auto'),
});

app.post('/api/ai/transcribe', rateLimit(20, 60_000), async (req: Request, res: Response) => {
  const parsed = TranscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid audio payload.' });
    return;
  }
  try {
    const result = await transcribeAudio({
      base64Audio: parsed.data.audioBase64,
      mimeType: parsed.data.mimeType,
      language: parsed.data.language,
      preferredProvider: parsed.data.preferredProvider,
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Transcription failed.';
    res.status(502).json({ error: message });
  }
});

const ExtractSchema = z.object({
  transcript: z.string().min(3).max(2000),
  language: z.enum(['en', 'hi', 'te']).default('en'),
  preferredProvider: z.enum(['auto', 'gemini', 'openai']).default('auto'),
});

app.post('/api/ai/extract-profile', rateLimit(30, 60_000), async (req: Request, res: Response) => {
  const parsed = ExtractSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a transcript with at least 3 characters.' });
    return;
  }
  try {
    const mode = getValidatedMode(req);
    const result = await extractWorkerProfile({
      transcript: parsed.data.transcript,
      preferredLanguage: parsed.data.language,
      mode,
      preferredProvider: parsed.data.preferredProvider,
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Profile extraction failed.';
    res.status(502).json({ error: message });
  }
});

const TtsSchema = z.object({
  text: z.string().min(1).max(700),
  language: z.enum(['en', 'hi', 'te']).default('en'),
});

app.post('/api/ai/tts', rateLimit(30, 60_000), async (req: Request, res: Response) => {
  const parsed = TtsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid TTS input.' });
    return;
  }
  if (!hasGeminiKey()) {
    res.status(503).json({
      error: 'Server TTS is unavailable without GEMINI_API_KEY; use browser speech synthesis.',
      fallback: 'browser-speech-synthesis',
    });
    return;
  }
  try {
    const audio = await generateSpeechWav(parsed.data);
    res.json(audio);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'TTS generation failed.',
      fallback: 'browser-speech-synthesis',
    });
  }
});

// ---------- Worker Profile Routes ----------
const ProfileUpdateSchema = z.object({
  name: z.string().max(80).nullable().optional(),
  occupation: z.string().max(80).nullable().optional(),
  skills: z.array(z.string().max(60)).max(20).optional(),
  experience_years: z.number().min(0).max(60).nullable().optional(),
  location: z.string().max(80).nullable().optional(),
  wage_expectation: z.number().min(500).max(500000).nullable().optional(),
  language: z.enum(['English', 'Hindi', 'Telugu']).optional(),
  transcript: z.string().max(2000).optional(),
  phone: z.string().max(25).optional(),
  availability: z.string().max(60).optional(),
  bio: z.string().max(500).optional(),
});

app.get('/api/worker/profile', requireAuth, requireRole('worker'), (req: AuthedRequest, res: Response) => {
  const profile = store.findWorkerProfileByUserId(req.user!.sub);
  res.json({ profile: profile ?? null });
});

app.put('/api/worker/profile', requireAuth, requireRole('worker'), async (req: AuthedRequest, res: Response) => {
  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile fields.' });
    return;
  }
  const existing = store.findWorkerProfileByUserId(req.user!.sub);
  const now = new Date().toISOString();
  const updated: WorkerProfile = {
    id: existing?.id ?? `wrk-${crypto.randomUUID()}`,
    userId: req.user!.sub,
    name: parsed.data.name !== undefined ? parsed.data.name : existing?.name ?? req.user!.name,
    occupation: parsed.data.occupation !== undefined ? parsed.data.occupation : existing?.occupation ?? null,
    skills: parsed.data.skills ?? existing?.skills ?? [],
    experience_years:
      parsed.data.experience_years !== undefined ? parsed.data.experience_years : existing?.experience_years ?? null,
    location: parsed.data.location !== undefined ? parsed.data.location : existing?.location ?? null,
    wage_expectation:
      parsed.data.wage_expectation !== undefined ? parsed.data.wage_expectation : existing?.wage_expectation ?? null,
    language: parsed.data.language ?? existing?.language ?? 'English',
    transcript: parsed.data.transcript ?? existing?.transcript,
    phone: parsed.data.phone ?? existing?.phone,
    availability: parsed.data.availability ?? existing?.availability,
    bio: parsed.data.bio ?? existing?.bio,
    extractionProvider: existing?.extractionProvider,
    isSynthetic: false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await store.upsertWorkerProfile(updated);
  res.json({ profile: updated });
});

// ---------- Dynamic Hybrid Ranking & Jobs Routes ----------
const RecommendSchema = z.object({
  profile: z.object({
    occupation: z.string().nullable().optional(),
    skills: z.array(z.string()).default([]),
    experience_years: z.number().min(0).max(60).nullable().optional(),
    location: z.string().nullable().optional(),
    wage_expectation: z.number().min(0).max(500000).nullable().optional(),
    transcript: z.string().optional(),
  }),
  topK: z.number().int().min(1).max(50).default(5),
  weights: z
    .object({
      alpha: z.number().min(0).max(1),
      beta: z.number().min(0).max(1),
      gamma: z.number().min(0).max(1),
      delta: z.number().min(0).max(1),
    })
    .optional(),
  filters: z
    .object({
      occupation: z.string().optional(),
      location: z.string().optional(),
      jobType: z.string().optional(),
      minSalary: z.number().optional(),
      maxExperience: z.number().optional(),
      minMatch: z.number().optional(),
      search: z.string().optional(),
    })
    .optional(),
});

app.post('/api/recommendations', async (req: Request, res: Response) => {
  const parsed = RecommendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recommendation request.' });
    return;
  }
  const startMs = performance.now();
  const { profile, topK, filters } = parsed.data;
  const weights = parsed.data.weights ?? store.getRankingWeights();

  let activeJobs = store.getJobs().filter((j) => j.status === 'active');

  if (filters) {
    if (filters.occupation && filters.occupation !== 'All') {
      activeJobs = activeJobs.filter((j) => j.occupation === filters.occupation);
    }
    if (filters.location && filters.location !== 'All') {
      activeJobs = activeJobs.filter((j) => j.location === filters.location);
    }
    if (filters.jobType && filters.jobType !== 'All') {
      activeJobs = activeJobs.filter((j) => j.jobType === filters.jobType);
    }
    if (typeof filters.minSalary === 'number' && filters.minSalary > 0) {
      activeJobs = activeJobs.filter((j) => j.offeredWage >= filters.minSalary!);
    }
    if (typeof filters.maxExperience === 'number') {
      activeJobs = activeJobs.filter((j) => j.requiredExperienceYears <= filters.maxExperience!);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      activeJobs = activeJobs.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q) ||
          j.employerName.toLowerCase().includes(q) ||
          j.location.toLowerCase().includes(q) ||
          j.requiredSkills.some((s) => s.toLowerCase().includes(q)),
      );
    }
  }

  const workerText = workerProfileToText(profile);
  let engine: MatchingEngine = 'char-ngram-tfidf';
  let queryVec: number[] | null = null;
  let e5FailedReason: string | null = null;

  // Attempt actual intfloat/multilingual-e5-small embeddings when configured
  if (hasEmbeddingEndpoint() && workerText.length > 0) {
    try {
      const queryEmbeds = await fetchMultilingualE5Embeddings([workerText], 'query');
      if (queryEmbeds && queryEmbeds[0]) {
        queryVec = queryEmbeds[0];
        engine = 'multilingual-e5-small';
        // Cache missing job passage embeddings
        const uncached = activeJobs.filter((j) => !store.getJobEmbedding(j.id, 'multilingual-e5-small'));
        if (uncached.length > 0) {
          const texts = uncached.map((j) => jobPostingToText(j));
          const passageVecs = await fetchMultilingualE5Embeddings(texts, 'passage');
          if (passageVecs) {
            const now = new Date().toISOString();
            await Promise.all(
              uncached.map((job, idx) =>
                store.upsertJobEmbedding({
                  jobId: job.id,
                  engine: 'multilingual-e5-small',
                  modelName: 'intfloat/multilingual-e5-small',
                  vector: passageVecs[idx],
                  updatedAt: now,
                }),
              ),
            );
          }
        }
      }
    } catch (err) {
      e5FailedReason = err instanceof Error ? err.message : 'E5 service unavailable';
      engine = 'char-ngram-tfidf';
    }
  }

  const ranked: RankedJob[] = activeJobs.map((job) => {
    let semanticRaw = 0;
    if (engine === 'multilingual-e5-small' && queryVec) {
      const cached = store.getJobEmbedding(job.id, 'multilingual-e5-small');
      semanticRaw = cached ? cosineSimilarity(queryVec, cached.vector) : 0;
    } else {
      semanticRaw = charNgramCosineSimilarity(workerText, jobPostingToText(job));
    }

    const distanceKm = getDistanceBetweenLocationsKm(profile.location, job.location);
    const score = computeHybridScore({
      semanticRaw,
      workerExperience: profile.experience_years,
      requiredExperience: job.requiredExperienceYears,
      distanceKm,
      offeredWage: job.offeredWage,
      expectedWage: profile.wage_expectation,
      workerSkills: profile.skills,
      jobSkills: job.requiredSkills,
      weights,
      engine,
      semanticNormalizeMode: engine === 'multilingual-e5-small' ? 'affine' : 'nonnegative',
    });

    return { ...job, score };
  });

  ranked.sort((a, b) => b.score.finalScore - a.score.finalScore);
  const filteredByMinMatch =
    filters?.minMatch && filters.minMatch > 0
      ? ranked.filter((r) => r.score.matchPercentage >= filters.minMatch!)
      : ranked;

  const latencyMs = Number((performance.now() - startMs).toFixed(2));
  res.json({
    engine,
    engineLabel:
      engine === 'multilingual-e5-small'
        ? 'intfloat/multilingual-e5-small (Live E5 Service)'
        : 'Character n-gram TF-IDF Fallback (multilingual-e5-small unavailable)',
    fallbackReason: e5FailedReason,
    weightsUsed: weights,
    latencyMs,
    totalCandidates: activeJobs.length,
    recommendations: filteredByMinMatch.slice(0, topK),
  });
});

app.get('/api/jobs', (req: Request, res: Response) => {
  const occupation = typeof req.query.occupation === 'string' ? req.query.occupation : '';
  const location = typeof req.query.location === 'string' ? req.query.location : '';
  const jobType = typeof req.query.jobType === 'string' ? req.query.jobType : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const includeClosed = req.query.includeClosed === 'true';
  const minSalary = Number(req.query.minSalary || 0);
  const limit = Math.min(300, Math.max(1, Number(req.query.limit || 50)));

  let list = store.getJobs();
  if (!includeClosed) list = list.filter((j) => j.status === 'active');
  if (occupation && occupation !== 'All') list = list.filter((j) => j.occupation === occupation);
  if (location && location !== 'All') list = list.filter((j) => j.location === location);
  if (jobType && jobType !== 'All') list = list.filter((j) => j.jobType === jobType);
  if (Number.isFinite(minSalary) && minSalary > 0) list = list.filter((j) => j.offeredWage >= minSalary);
  if (search) {
    list = list.filter(
      (j) =>
        j.title.toLowerCase().includes(qOr(search)) ||
        j.description.toLowerCase().includes(qOr(search)) ||
        j.employerName.toLowerCase().includes(qOr(search)) ||
        j.location.toLowerCase().includes(qOr(search)),
    );
  }
  res.json({ total: list.length, jobs: list.slice(0, limit) });
});

function qOr(val: string): string {
  return val;
}

app.get('/api/jobs/:id', (req: Request, res: Response) => {
  const job = store.findJobById(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  res.json({ job });
});

app.post('/api/jobs/:id/report', optionalAuth, rateLimit(10, 60_000), async (req: Request, res: Response) => {
  const job = store.findJobById(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 240) : 'Suspicious or inaccurate listing';
  const updated: JobPosting = {
    ...job,
    reportedCount: (job.reportedCount || 0) + 1,
    reportReasons: [...(job.reportReasons || []), reason],
    updatedAt: new Date().toISOString(),
  };
  await store.upsertJob(updated);
  res.json({ reported: true, reportedCount: updated.reportedCount });
});

// ---------- Saved Jobs & Worker Applications ----------
app.get('/api/worker/saved-jobs', requireAuth, requireRole('worker'), (req: AuthedRequest, res: Response) => {
  const saved = store.getSavedJobs(req.user!.sub);
  const jobIds = saved.map((s) => s.jobId);
  const jobs = jobIds.map((id) => store.findJobById(id)).filter((j): j is JobPosting => Boolean(j));
  res.json({ jobIds, jobs });
});

app.post('/api/worker/saved-jobs/:jobId', requireAuth, requireRole('worker'), async (req: AuthedRequest, res: Response) => {
  const job = store.findJobById(String(req.params.jobId));
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  const isSaved = await store.toggleSavedJob(req.user!.sub, job.id);
  res.json({ jobId: job.id, saved: isSaved });
});

app.get('/api/worker/applications', requireAuth, requireRole('worker'), (req: AuthedRequest, res: Response) => {
  const apps = store
    .getApplications()
    .filter((a) => a.workerUserId === req.user!.sub)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ applications: apps });
});

app.post('/api/worker/applications', requireAuth, requireRole('worker'), async (req: AuthedRequest, res: Response) => {
  const jobId = typeof req.body?.jobId === 'string' ? req.body.jobId : '';
  const matchPercentage =
    typeof req.body?.matchPercentage === 'number' && Number.isFinite(req.body.matchPercentage)
      ? Math.max(0, Math.min(100, Math.round(req.body.matchPercentage)))
      : 0;
  const job = store.findJobById(jobId);
  if (!job || job.status !== 'active') {
    res.status(404).json({ error: 'Active job posting not found.' });
    return;
  }
  if (store.findDuplicateApplication(job.id, req.user!.sub)) {
    res.status(409).json({ error: 'You have already applied to this job.' });
    return;
  }
  const profile = store.findWorkerProfileByUserId(req.user!.sub);
  const now = new Date().toISOString();
  const application: ApplicationRecord = {
    id: `app-${crypto.randomUUID()}`,
    jobId: job.id,
    jobTitle: job.title,
    employerId: job.employerId,
    employerName: job.employerName,
    workerUserId: req.user!.sub,
    workerProfileId: profile?.id ?? '',
    workerName: profile?.name || req.user!.name,
    workerOccupation: profile?.occupation || 'Unspecified',
    workerExperience: profile?.experience_years ?? null,
    workerLocation: profile?.location ?? null,
    workerExpectedWage: profile?.wage_expectation ?? null,
    workerSkills: profile?.skills ?? [],
    status: 'Applied',
    matchPercentage,
    isSynthetic: false,
    createdAt: now,
    updatedAt: now,
  };
  await store.upsertApplication(application);

  const employer = store.findEmployerById(job.employerId);
  if (employer) {
    const empNotif = await store.addNotification({
      userId: employer.userId,
      title: 'New Job Application',
      message: `${application.workerName} applied for ${job.title}.`,
      type: 'application',
      notification_type: 'application_update',
      job_id: job.id,
      job_title: job.title,
      employer_name: job.employerName,
    });
    emitNotificationEvent(employer.userId, empNotif);
  }
  const workerNotif = await store.addNotification({
    userId: req.user!.sub,
    title: 'Application Submitted',
    message: `Your application for ${job.title} at ${job.employerName} was received.`,
    type: 'application',
    notification_type: 'application_update',
    job_id: job.id,
    job_title: job.title,
    employer_name: job.employerName,
  });
  await store.markNotificationApplied(req.user!.sub, job.id);
  emitNotificationEvent(req.user!.sub, workerNotif);
  emitUnreadCount(req.user!.sub);
  res.status(201).json({ application });
});

// ---------- Notifications, Real-Time Stream, Preferences & Push ----------
app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const unreadOnly = req.query.unreadOnly === 'true';
  let list = store.getNotifications(req.user!.sub);
  if (category === 'new_jobs') {
    list = list.filter((n) => n.notification_type === 'new_job' || n.notification_type === 'nearby_job' || n.type === 'job');
  } else if (category === 'nearby_jobs') {
    list = list.filter((n) => n.is_nearby === true || n.notification_type === 'nearby_job');
  } else if (category === 'application_updates') {
    list = list.filter(
      (n) =>
        n.notification_type === 'application_update' ||
        n.notification_type === 'hiring_confirmation' ||
        n.notification_type === 'employer_response' ||
        (n.type === 'application' && n.notification_type !== 'interview_alert'),
    );
  } else if (category === 'interview_alerts') {
    list = list.filter((n) => n.notification_type === 'interview_alert');
  }
  if (unreadOnly) {
    list = list.filter((n) => !n.read);
  }
  res.json({
    notifications: list,
    unreadCount: store.getUnreadNotificationCount(req.user!.sub),
    vapidConfigured: hasVapidKeys(),
  });
});

app.get('/api/notifications/unread-count', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ unreadCount: store.getUnreadNotificationCount(req.user!.sub) });
});

app.get('/api/notifications/stream', requireAuth, (req: AuthedRequest, res: Response) => {
  registerNotificationStream(req.user!.sub, res);
});

app.post('/api/notifications/read-all', requireAuth, async (req: AuthedRequest, res: Response) => {
  await store.markNotificationsRead(req.user!.sub);
  emitUnreadCount(req.user!.sub);
  res.json({ ok: true, unreadCount: 0 });
});

app.delete('/api/notifications/clear-read', requireAuth, async (req: AuthedRequest, res: Response) => {
  const removed = await store.clearReadNotifications(req.user!.sub);
  emitUnreadCount(req.user!.sub);
  res.json({ removed, unreadCount: store.getUnreadNotificationCount(req.user!.sub) });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthedRequest, res: Response) => {
  const updated = await store.markNotificationRead(req.user!.sub, String(req.params.id));
  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  emitUnreadCount(req.user!.sub);
  res.json({ notification: updated, unreadCount: store.getUnreadNotificationCount(req.user!.sub) });
});

app.post('/api/notifications/:id/click', requireAuth, async (req: AuthedRequest, res: Response) => {
  const updated = await store.markNotificationClicked(req.user!.sub, String(req.params.id));
  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  emitUnreadCount(req.user!.sub);
  res.json({ notification: updated, unreadCount: store.getUnreadNotificationCount(req.user!.sub) });
});

app.delete('/api/notifications/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  const deleted = await store.deleteNotification(req.user!.sub, String(req.params.id));
  if (!deleted) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  emitUnreadCount(req.user!.sub);
  res.json({ deleted: true, unreadCount: store.getUnreadNotificationCount(req.user!.sub) });
});

const NotificationPrefsSchema = z.object({
  preferred_language: z.enum(['en', 'hi', 'te']),
  preferred_locations: z.array(z.string().min(1).max(60)).max(15).default([]),
  preferred_job_categories: z.array(z.string().min(1).max(60)).max(15).default([]),
  maximum_distance_km: z
    .number()
    .nullable()
    .refine((v) => v === null || [5, 10, 20, 50].includes(v), {
      message: 'Radius must be 5, 10, 20, 50 km, or null for Anywhere.',
    }),
  minimum_salary: z.number().min(0).max(500000).nullable().default(null),
  minimum_match_score: z.number().min(0).max(100).default(70),
  push_enabled: z.boolean().default(false),
  nearby_alerts_enabled: z.boolean().default(true),
  new_job_alerts_enabled: z.boolean().default(true),
  audio_enabled: z.boolean().default(false),
  notification_frequency: z.enum(['instant', 'daily']).default('instant'),
  detected_lat: z.number().min(-90).max(90).nullable().optional(),
  detected_lon: z.number().min(-180).max(180).nullable().optional(),
  manual_location: z.string().max(80).nullable().optional(),
});

app.get('/api/worker/notification-preferences', requireAuth, requireRole('worker'), (req: AuthedRequest, res: Response) => {
  const user = store.findUserById(req.user!.sub);
  const prefs = store.getNotificationPreferences(req.user!.sub, user?.preferredLanguage ?? 'en');
  res.json({ preferences: prefs, vapidConfigured: hasVapidKeys() });
});

app.put('/api/worker/notification-preferences', requireAuth, requireRole('worker'), async (req: AuthedRequest, res: Response) => {
  const parsed = NotificationPrefsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid notification preferences.' });
    return;
  }
  const existing = store.getNotificationPreferences(req.user!.sub);
  const updated: NotificationPreferencesRecord = {
    worker_id: req.user!.sub,
    ...parsed.data,
    detected_lat: parsed.data.detected_lat !== undefined ? parsed.data.detected_lat : existing.detected_lat ?? null,
    detected_lon: parsed.data.detected_lon !== undefined ? parsed.data.detected_lon : existing.detected_lon ?? null,
    manual_location: parsed.data.manual_location !== undefined ? parsed.data.manual_location : existing.manual_location ?? null,
    updated_at: new Date().toISOString(),
  };
  const saved = await store.upsertNotificationPreferences(updated);
  res.json({ preferences: saved, vapidConfigured: hasVapidKeys() });
});

// Web Push public key & subscription management
app.get('/api/push/public-key', (_req: Request, res: Response) => {
  const configured = hasVapidKeys();
  res.json({
    vapidPublicKey: configured ? config.vapidPublicKey : null,
    configured,
  });
});

function isValidPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const PushSubscribeSchema = z.object({
  endpoint: z.string().min(10).max(2048).refine(isValidPushEndpoint, {
    message: 'Push subscription endpoint must be a valid HTTPS URL.',
  }),
  keys: z
    .object({
      p256dh: z.string().min(10).max(512),
      auth: z.string().min(6).max(256),
    })
    .optional(),
  provider: z.enum(['web-push', 'fcm-token']).default('web-push'),
});

app.post('/api/push/subscribe', requireAuth, requireRole('worker'), rateLimit(15, 60_000), async (req: AuthedRequest, res: Response) => {
  const parsed = PushSubscribeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid push subscription.' });
    return;
  }
  const now = new Date().toISOString();
  const rec: PushSubscriptionRecord = {
    subscription_id: `sub-${crypto.randomUUID()}`,
    worker_id: req.user!.sub,
    device_token_or_endpoint: parsed.data.endpoint,
    keys: parsed.data.keys,
    provider: parsed.data.provider,
    subscription_status: 'active',
    created_at: now,
    updated_at: now,
  };
  const saved = await store.upsertPushSubscription(rec);
  res.status(201).json({ subscription: saved, vapidConfigured: hasVapidKeys() });
});

app.delete('/api/push/subscribe', requireAuth, requireRole('worker'), async (req: AuthedRequest, res: Response) => {
  const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : undefined;
  const removed = await store.deletePushSubscription(req.user!.sub, endpoint);
  res.json({ removed });
});

// Worker Dashboard smart job feeds (uses existing R = 0.40S + 0.20E + 0.00L + 0.40W unchanged)
app.get('/api/worker/job-feeds', requireAuth, requireRole('worker'), (req: AuthedRequest, res: Response) => {
  const profile = store.findWorkerProfileByUserId(req.user!.sub);
  const user = store.findUserById(req.user!.sub);
  const prefs = store.getNotificationPreferences(req.user!.sub, user?.preferredLanguage ?? 'en');
  const weights = store.getRankingWeights();

  const filterLocation = typeof req.query.location === 'string' ? req.query.location : '';
  const filterOccupation = typeof req.query.occupation === 'string' ? req.query.occupation : '';
  const filterMinSalary = Number(req.query.minSalary || 0);
  const filterPostedDays = Number(req.query.postedWithinDays || 0);
  const filterMinMatch = req.query.minMatch !== undefined ? Number(req.query.minMatch) : prefs.minimum_match_score;
  const filterMaxDist =
    req.query.maxDistanceKm !== undefined && req.query.maxDistanceKm !== '' && req.query.maxDistanceKm !== 'any'
      ? Number(req.query.maxDistanceKm)
      : prefs.maximum_distance_km;

  let activeJobs = store.getJobs().filter((j) => j.status === 'active');
  if (filterLocation && filterLocation !== 'All') activeJobs = activeJobs.filter((j) => j.location === filterLocation);
  if (filterOccupation && filterOccupation !== 'All') activeJobs = activeJobs.filter((j) => j.occupation === filterOccupation);
  if (Number.isFinite(filterMinSalary) && filterMinSalary > 0) activeJobs = activeJobs.filter((j) => j.offeredWage >= filterMinSalary);
  if (Number.isFinite(filterPostedDays) && filterPostedDays > 0) {
    const cutoff = Date.now() - filterPostedDays * 24 * 60 * 60 * 1000;
    activeJobs = activeJobs.filter((j) => new Date(j.createdAt).getTime() >= cutoff);
  }

  const workerText = profile ? workerProfileToText(profile) : '';
  const workerLoc = prefs.manual_location || profile?.location || null;

  const enriched = activeJobs.map((job) => {
    const distanceKm = computeWorkerToJobDistanceKm({
      workerDetectedLat: prefs.detected_lat,
      workerDetectedLon: prefs.detected_lon,
      workerLocation: workerLoc,
      jobLocation: job.location,
    });
    const semanticRaw = workerText ? charNgramCosineSimilarity(workerText, jobPostingToText(job)) : 0;
    const score = computeHybridScore({
      semanticRaw,
      workerExperience: profile?.experience_years ?? null,
      requiredExperience: job.requiredExperienceYears,
      distanceKm,
      offeredWage: job.offeredWage,
      expectedWage: profile?.wage_expectation ?? null,
      workerSkills: profile?.skills ?? [],
      jobSkills: job.requiredSkills,
      weights,
      engine: 'char-ngram-tfidf',
      semanticNormalizeMode: 'nonnegative',
    });
    return {
      ...job,
      score,
      distanceKm,
      isNew: isRecentlyPosted(job.createdAt, 72),
    };
  });

  const recommendedJobs = [...enriched].sort((a, b) => b.score.finalScore - a.score.finalScore).slice(0, 8);
  const highMatchJobs = enriched
    .filter((j) => j.score.matchPercentage >= (Number.isFinite(filterMinMatch) ? filterMinMatch : 70))
    .sort((a, b) => b.score.matchPercentage - a.score.matchPercentage)
    .slice(0, 8);
  const nearbyJobs = enriched
    .filter((j) => j.distanceKm !== null && (filterMaxDist === null || !Number.isFinite(filterMaxDist) || j.distanceKm <= filterMaxDist))
    .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999))
    .slice(0, 8);
  const recentJobs = [...enriched].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);

  res.json({
    weightsUsed: weights,
    referenceLocation: workerLoc,
    hasDetectedGps: typeof prefs.detected_lat === 'number' && typeof prefs.detected_lon === 'number',
    recommendedJobs,
    highMatchJobs,
    nearbyJobs,
    recentJobs,
  });
});

// ---------- Employer Routes ----------
const EmployerProfileSchema = z.object({
  companyName: z.string().min(2).max(100),
  contactPerson: z.string().min(2).max(80),
  phone: z.string().max(25).default(''),
  location: z.string().min(2).max(60),
  industry: z.string().min(2).max(60),
  description: z.string().max(500).default(''),
});

app.get('/api/employer/dashboard', requireAuth, requireRole('employer'), (req: AuthedRequest, res: Response) => {
  const employer = store.findEmployerByUserId(req.user!.sub);
  if (!employer) {
    res.status(404).json({ error: 'Employer profile not found.' });
    return;
  }
  const jobs = store.getJobs().filter((j) => j.employerId === employer.id);
  const applications = store.getApplications().filter((a) => a.employerId === employer.id);
  const workers = store.getWorkerProfiles();

  // Compute recommended workers matching employer's active jobs
  const activeJobs = jobs.filter((j) => j.status === 'active');
  const recommendedWorkers = activeJobs.slice(0, 3).flatMap((job) => {
    const scored = workers
      .map((w) => {
        const s = charNgramCosineSimilarity(workerProfileToText(w), jobPostingToText(job));
        const d = getDistanceBetweenLocationsKm(w.location, job.location);
        const breakdown = computeHybridScore({
          semanticRaw: s,
          workerExperience: w.experience_years,
          requiredExperience: job.requiredExperienceYears,
          distanceKm: d,
          offeredWage: job.offeredWage,
          expectedWage: w.wage_expectation,
          workerSkills: w.skills,
          jobSkills: job.requiredSkills,
          weights: store.getRankingWeights(),
          engine: 'char-ngram-tfidf',
        });
        return {
          workerId: w.id,
          workerName: w.name || 'Unnamed Worker',
          occupation: w.occupation,
          location: w.location,
          experience_years: w.experience_years,
          wage_expectation: w.wage_expectation,
          language: w.language,
          skills: w.skills,
          isSynthetic: w.isSynthetic,
          forJobId: job.id,
          forJobTitle: job.title,
          matchPercentage: breakdown.matchPercentage,
        };
      })
      .sort((a, b) => b.matchPercentage - a.matchPercentage)
      .slice(0, 4);
    return scored;
  });

  res.json({ employer, jobs, applications, recommendedWorkers });
});

app.put('/api/employer/profile', requireAuth, requireRole('employer'), async (req: AuthedRequest, res: Response) => {
  const parsed = EmployerProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid company details.' });
    return;
  }
  const existing = store.findEmployerByUserId(req.user!.sub);
  const now = new Date().toISOString();
  const updated: EmployerProfile = {
    id: existing?.id ?? `emp-${crypto.randomUUID()}`,
    userId: req.user!.sub,
    ...parsed.data,
    verified: existing?.verified ?? false,
    isSynthetic: existing?.isSynthetic ?? false,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await store.upsertEmployer(updated);
  res.json({ employer: updated });
});

const JobCreateSchema = z.object({
  title: z.string().min(2).max(100),
  occupation: z.enum([
    'Electrician',
    'Plumber',
    'Driver',
    'Delivery Rider',
    'Carpenter',
    'Welder',
    'Construction Worker',
    'Painter',
    'Cook',
    'Cleaner',
    'Security Guard',
    'Domestic Worker',
  ]),
  description: z.string().min(10).max(1200),
  language: z.enum(['English', 'Hindi', 'Telugu']).default('English'),
  requiredSkills: z.array(z.string().min(1).max(60)).min(1).max(15),
  requiredExperienceYears: z.number().min(0).max(30),
  offeredWage: z.number().min(1000).max(300000),
  location: z.enum([
    'Madhapur',
    'Gachibowli',
    'Kondapur',
    'Kukatpally',
    'Miyapur',
    'Ameerpet',
    'Secunderabad',
    'Uppal',
    'LB Nagar',
    'Hitech City',
  ]),
  jobType: z.enum(['Full-time', 'Part-time', 'Daily Wage', 'Contract']),
  vacancies: z.number().int().min(1).max(100),
  status: z.enum(['active', 'closed']).optional(),
});

app.post('/api/employer/jobs', requireAuth, requireRole('employer'), async (req: AuthedRequest, res: Response) => {
  const employer = store.findEmployerByUserId(req.user!.sub);
  if (!employer) {
    res.status(404).json({ error: 'Employer profile not found.' });
    return;
  }
  const parsed = JobCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid job posting data.' });
    return;
  }
  const now = new Date().toISOString();
  const job: JobPosting = {
    id: `job-${crypto.randomUUID()}`,
    employerId: employer.id,
    employerName: employer.companyName,
    ...parsed.data,
    status: parsed.data.status ?? 'active',
    isSynthetic: false,
    createdAt: now,
    updatedAt: now,
  };
  await store.upsertJob(job);
  const notificationSummary = job.status === 'active' ? await dispatchJobNotifications(job) : null;
  res.status(201).json({ job, notificationSummary });
});

app.put('/api/employer/jobs/:id', requireAuth, requireRole('employer'), async (req: AuthedRequest, res: Response) => {
  const employer = store.findEmployerByUserId(req.user!.sub);
  const existing = store.findJobById(String(req.params.id));
  if (!employer || !existing || existing.employerId !== employer.id) {
    res.status(404).json({ error: 'Job posting not found or access denied.' });
    return;
  }
  const parsed = JobCreateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid job update.' });
    return;
  }
  const updated: JobPosting = {
    ...existing,
    ...parsed.data,
    updatedAt: new Date().toISOString(),
  };
  await store.upsertJob(updated);
  res.json({ job: updated });
});

const ApplicationStatusSchema = z.object({
  status: z.enum(['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected']),
  notes: z.string().max(400).optional(),
});

app.patch('/api/employer/applications/:id', requireAuth, requireRole('employer'), async (req: AuthedRequest, res: Response) => {
  const employer = store.findEmployerByUserId(req.user!.sub);
  const existing = store.findApplicationById(String(req.params.id));
  if (!employer || !existing || existing.employerId !== employer.id) {
    res.status(404).json({ error: 'Application not found or unauthorized.' });
    return;
  }
  const parsed = ApplicationStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update.' });
    return;
  }
  const updated: ApplicationRecord = {
    ...existing,
    status: parsed.data.status as ApplicationStatus,
    notes: parsed.data.notes ?? existing.notes,
    updatedAt: new Date().toISOString(),
  };
  await store.upsertApplication(updated);
  await dispatchApplicationStatusNotification({
    workerUserId: existing.workerUserId,
    status: parsed.data.status,
    jobId: existing.jobId,
    jobTitle: existing.jobTitle,
    employerName: existing.employerName,
  });
  res.json({ application: updated });
});

// ---------- Admin Routes ----------
app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  const users = store.getUsers().map(toSafeUser);
  const employers = store.getEmployers();
  const jobs = store.getJobs();
  const applications = store.getApplications();
  const workers = store.getWorkerProfiles();
  const activeProviders = getActiveProviders();

  res.json({
    counts: {
      totalUsers: users.length,
      totalWorkers: workers.length,
      totalEmployers: employers.length,
      verifiedEmployers: employers.filter((e) => e.verified).length,
      activeJobs: jobs.filter((j) => j.status === 'active').length,
      closedJobs: jobs.filter((j) => j.status === 'closed').length,
      totalApplications: applications.length,
      reportedJobs: jobs.filter((j) => (j.reportedCount || 0) > 0).length,
      syntheticJobs: jobs.filter((j) => j.isSynthetic).length,
      syntheticWorkers: workers.filter((w) => w.isSynthetic).length,
    },
    users: users.slice(0, 60),
    employers,
    reportedListings: jobs.filter((j) => (j.reportedCount || 0) > 0),
    recentJobs: jobs.slice(0, 25),
    applications: applications.slice(0, 40),
    rankingWeights: store.getRankingWeights(),
    storageEngine: store.engine,
    providers: activeProviders,
  });
});

app.patch('/api/admin/employers/:id/verify', requireAuth, requireRole('admin'), async (req: AuthedRequest, res: Response) => {
  const emp = store.findEmployerById(String(req.params.id));
  if (!emp) {
    res.status(404).json({ error: 'Employer not found.' });
    return;
  }
  const verified = Boolean(req.body?.verified);
  const updated: EmployerProfile = { ...emp, verified, updatedAt: new Date().toISOString() };
  await store.upsertEmployer(updated);
  await store.addNotification({
    userId: emp.userId,
    title: verified ? 'Company Verified' : 'Verification Updated',
    message: verified
      ? `Your employer account (${emp.companyName}) has been verified by an administrator.`
      : `Verification status for ${emp.companyName} was set to unverified.`,
    type: 'verification',
  });
  res.json({ employer: updated });
});

app.delete('/api/admin/jobs/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res: Response) => {
  const job = store.findJobById(String(req.params.id));
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  await store.deleteJob(job.id);
  res.json({ deleted: true });
});

const WeightsSchema = z.object({
  alpha: z.number().min(0).max(1),
  beta: z.number().min(0).max(1),
  gamma: z.number().min(0).max(1),
  delta: z.number().min(0).max(1),
});

app.put('/api/admin/ranking-weights', requireAuth, requireRole('admin'), async (req: AuthedRequest, res: Response) => {
  const parsed = WeightsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ranking weights.' });
    return;
  }
  const sum = parsed.data.alpha + parsed.data.beta + parsed.data.gamma + parsed.data.delta;
  if (Math.abs(sum - 1) > 0.01) {
    res.status(400).json({ error: `Weights must sum to 1.00 (received ${sum.toFixed(2)}).` });
    return;
  }
  const saved = await store.setRankingWeights(parsed.data);
  res.json({ rankingWeights: saved });
});

app.get('/api/admin/notification-analytics', requireAuth, requireRole('admin'), (_req: AuthedRequest, res: Response) => {
  res.json({ analytics: store.getNotificationAnalytics(hasVapidKeys()) });
});

// ---------- Research Analytics & Live Evaluation ----------
app.get('/api/research/benchmarks', (_req: Request, res: Response) => {
  const jobs = store.getJobs();
  const workers = store.getWorkerProfiles();
  const langBreakdown = {
    jobs: {
      English: jobs.filter((j) => j.language === 'English').length,
      Hindi: jobs.filter((j) => j.language === 'Hindi').length,
      Telugu: jobs.filter((j) => j.language === 'Telugu').length,
    },
    workers: {
      English: workers.filter((w) => w.language === 'English').length,
      Hindi: workers.filter((w) => w.language === 'Hindi').length,
      Telugu: workers.filter((w) => w.language === 'Telugu').length,
    },
  };
  res.json({
    reported: REPORTED_RESEARCH_BENCHMARKS,
    liveDatasetDistribution: langBreakdown,
    savedEvaluations: store.getEvaluationResults(),
  });
});

const EvalRequestSchema = z.object({
  label: z.string().min(1).max(100).default('Annotated Evaluation Set'),
  k: z.number().int().min(1).max(20).default(5),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        referenceTranscript: z.string().optional(),
        predictedTranscript: z.string().optional(),
        expectedProfile: z.record(z.string(), z.unknown()).optional(),
        predictedProfile: z.record(z.string(), z.unknown()).optional(),
        relevantJobIds: z.array(z.string()).optional(),
        rankedJobIds: z.array(z.string()).optional(),
        matchingLatencyMs: z.number().optional(),
        endToEndLatencyMs: z.number().optional(),
      }),
    )
    .min(1)
    .max(500),
});

app.post('/api/evaluation/run', async (req: Request, res: Response) => {
  const parsed = EvalRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid evaluation dataset format.' });
    return;
  }
  const metrics = evaluateDataset(parsed.data.items as Parameters<typeof evaluateDataset>[0], parsed.data.k, parsed.data.label);
  const saved = await store.addEvaluationResult(metrics);
  res.json({ result: saved });
});

// Safe API error fallback
app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled server error:', err.message);
  res.status(500).json({ error: 'Internal server error.' });
});

async function start(): Promise<void> {
  await store.connect();

  if (config.nodeEnv === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // In Vite 8 middlewareMode with hmr/ws disabled, @vite/client still invokes
    // transport.connect(...) unconditionally. Neutralize only that call while
    // preserving all module/CSS exports (updateStyle, createHotContext, etc.).
    app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in preview middleware mode */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Kaam Saathi server listening on http://localhost:${config.port} (storage: ${store.engine})`);
  });
}

start().catch((err) => {
  console.error('Failed to start Kaam Saathi server:', err);
  process.exit(1);
});

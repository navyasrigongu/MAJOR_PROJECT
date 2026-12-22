import type { Response } from 'express';
import * as webpushNs from 'web-push';

const webpush = (webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs;
import {
  charNgramCosineSimilarity,
  computeHybridScore,
  cosineSimilarity,
  getDistanceBetweenLocationsKm,
  haversineDistanceKm,
  HYDERABAD_LOCATIONS,
  jobPostingToText,
  normalizeLocation,
  workerProfileToText,
} from '../../shared/math.ts';
import { buildMultilingualJobNotification, buildMultilingualStatusNotification } from '../../shared/notifications.ts';
import type {
  JobPosting,
  LanguageCode,
  MatchingEngine,
  NotificationRecord,
} from '../../shared/types.ts';
import { config, hasEmbeddingEndpoint, hasVapidKeys } from '../config.ts';
import { store } from '../store.ts';
import { fetchMultilingualE5Embeddings } from './ai.ts';

// Configure real Web Push VAPID credentials when supplied in environment
if (hasVapidKeys()) {
  try {
    webpush.setVapidDetails(config.vapidSubject, config.vapidPublicKey, config.vapidPrivateKey);
  } catch (err) {
    console.warn('Web Push VAPID configuration failed:', err instanceof Error ? err.message : err);
  }
}

// ---------- Real-Time Server-Sent Events (SSE) Hub ----------
const userStreams = new Map<string, Set<Response>>();

export function registerNotificationStream(userId: string, res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  let set = userStreams.get(userId);
  if (!set) {
    set = new Set();
    userStreams.set(userId, set);
  }
  set.add(res);

  // Send initial unread count sync
  writeEvent(res, 'sync', {
    unreadCount: store.getUnreadNotificationCount(userId),
    vapidConfigured: hasVapidKeys(),
  });

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 25_000);

  const cleanup = () => {
    clearInterval(keepAlive);
    const current = userStreams.get(userId);
    if (current) {
      current.delete(res);
      if (current.size === 0) userStreams.delete(userId);
    }
  };
  res.on('close', cleanup);
  res.on('finish', cleanup);
}

function writeEvent(res: Response, eventName: string, payload: unknown): void {
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
  } catch {
    // Closed connection will be cleaned up on close event
  }
}

export function emitNotificationEvent(userId: string, notification: NotificationRecord): void {
  const streams = userStreams.get(userId);
  if (!streams || streams.size === 0) return;
  const unreadCount = store.getUnreadNotificationCount(userId);
  for (const res of streams) {
    writeEvent(res, 'notification', { notification, unreadCount });
  }
}

export function emitUnreadCount(userId: string): void {
  const streams = userStreams.get(userId);
  if (!streams || streams.size === 0) return;
  const unreadCount = store.getUnreadNotificationCount(userId);
  for (const res of streams) {
    writeEvent(res, 'count', { unreadCount });
  }
}

// ---------- Web Push Dispatch (only when VAPID keys are configured) ----------
async function sendWebPushIfConfigured(
  userId: string,
  notification: NotificationRecord,
): Promise<'delivered_push' | 'delivered_in_app' | 'failed'> {
  if (!hasVapidKeys()) {
    return 'delivered_in_app';
  }
  const subs = store.getPushSubscriptionsForWorker(userId);
  if (subs.length === 0) {
    return 'delivered_in_app';
  }
  const payload = JSON.stringify({
    title: notification.title,
    body: notification.message,
    jobId: notification.job_id ?? null,
    notificationId: notification.id,
    url: notification.job_id ? `/#/jobs?jobId=${encodeURIComponent(notification.job_id)}` : '/#/notifications',
    tag: notification.job_id ? `job-${notification.job_id}` : notification.id,
  });

  let anyDelivered = false;
  let anyFailed = false;
  for (const sub of subs) {
    if (sub.provider !== 'web-push' || !sub.keys?.p256dh || !sub.keys?.auth) continue;
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.device_token_or_endpoint,
          keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
        },
        payload,
      );
      anyDelivered = true;
    } catch (err) {
      const statusCode = (err as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await store.markPushSubscriptionStatus(sub.subscription_id, 'expired');
      }
      anyFailed = true;
    }
  }
  if (anyDelivered) return 'delivered_push';
  return anyFailed ? 'failed' : 'delivered_in_app';
}

// ---------- Compute Distance Helper ----------
export function computeWorkerToJobDistanceKm(params: {
  workerDetectedLat?: number | null;
  workerDetectedLon?: number | null;
  workerLocation?: string | null;
  jobLocation: string;
}): number | null {
  const jobCanon = normalizeLocation(params.jobLocation);
  if (
    typeof params.workerDetectedLat === 'number' &&
    typeof params.workerDetectedLon === 'number' &&
    Number.isFinite(params.workerDetectedLat) &&
    Number.isFinite(params.workerDetectedLon) &&
    jobCanon &&
    HYDERABAD_LOCATIONS[jobCanon]
  ) {
    const target = HYDERABAD_LOCATIONS[jobCanon];
    return haversineDistanceKm(params.workerDetectedLat, params.workerDetectedLon, target.lat, target.lon);
  }
  return getDistanceBetweenLocationsKm(params.workerLocation, params.jobLocation);
}

// ---------- Smart Job Matching & Notification Dispatcher ----------
export interface JobDispatchSummary {
  eligibleWorkersChecked: number;
  notificationsCreated: number;
  nearbyAlertsCreated: number;
  pushDelivered: number;
  pushFailed: number;
  duplicatesSkipped: number;
  vapidConfigured: boolean;
  engine: MatchingEngine;
}

export async function dispatchJobNotifications(job: JobPosting): Promise<JobDispatchSummary> {
  const summary: JobDispatchSummary = {
    eligibleWorkersChecked: 0,
    notificationsCreated: 0,
    nearbyAlertsCreated: 0,
    pushDelivered: 0,
    pushFailed: 0,
    duplicatesSkipped: 0,
    vapidConfigured: hasVapidKeys(),
    engine: 'char-ngram-tfidf',
  };

  // Never dispatch alerts for closed/non-active postings
  if (job.status !== 'active') return summary;

  const jobText = jobPostingToText(job);
  let jobEmbeddingVec: number[] | null = null;

  if (hasEmbeddingEndpoint()) {
    try {
      const vecs = await fetchMultilingualE5Embeddings([jobText], 'passage');
      if (vecs && vecs[0]) {
        jobEmbeddingVec = vecs[0];
        summary.engine = 'multilingual-e5-small';
        await store.upsertJobEmbedding({
          jobId: job.id,
          engine: 'multilingual-e5-small',
          modelName: 'intfloat/multilingual-e5-small',
          vector: jobEmbeddingVec,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      summary.engine = 'char-ngram-tfidf';
    }
  }

  // Only match registered real worker accounts (plus explicit demo worker account so Demo Mode showcases cleanly)
  const registeredWorkerUsers = store.getUsers().filter((u) => u.role === 'worker');
  const weights = store.getRankingWeights(); // Strictly preserves R = 0.40S + 0.20E + 0.00L + 0.40W

  for (const user of registeredWorkerUsers) {
    const profile = store.findWorkerProfileByUserId(user.id);
    if (!profile) continue;
    summary.eligibleWorkersChecked += 1;

    // Duplicate prevention
    if (store.hasJobNotification(user.id, job.id)) {
      summary.duplicatesSkipped += 1;
      continue;
    }

    const prefs = store.getNotificationPreferences(user.id, user.preferredLanguage);
    if (!prefs.new_job_alerts_enabled && !prefs.nearby_alerts_enabled) {
      continue;
    }

    // Separate notification eligibility filters (do NOT alter ranking formula)
    if (prefs.minimum_salary !== null && job.offeredWage < prefs.minimum_salary) {
      continue;
    }
    if (
      prefs.preferred_job_categories.length > 0 &&
      !prefs.preferred_job_categories.includes(job.occupation)
    ) {
      // Allow high-cross-occupation matches only if skills overlap directly
      const hasDirectSkill = job.requiredSkills.some((js) =>
        profile.skills.some((ws) => ws.toLowerCase() === js.toLowerCase()),
      );
      if (!hasDirectSkill) continue;
    }

    const workerLoc = prefs.manual_location || profile.location;
    const distanceKm = computeWorkerToJobDistanceKm({
      workerDetectedLat: prefs.detected_lat,
      workerDetectedLon: prefs.detected_lon,
      workerLocation: workerLoc,
      jobLocation: job.location,
    });

    // Check travel distance / radius filter separately from ranking weights
    if (prefs.maximum_distance_km !== null && distanceKm !== null && distanceKm > prefs.maximum_distance_km) {
      continue;
    }

    // Compute semantic similarity + original hybrid score (R = 0.40S + 0.20E + 0.00L + 0.40W)
    const workerText = workerProfileToText(profile);
    let semanticRaw = 0;
    if (summary.engine === 'multilingual-e5-small' && jobEmbeddingVec && workerText.length > 0) {
      try {
        const qVecs = await fetchMultilingualE5Embeddings([workerText], 'query');
        semanticRaw = qVecs?.[0] ? cosineSimilarity(qVecs[0], jobEmbeddingVec) : 0;
      } catch {
        semanticRaw = charNgramCosineSimilarity(workerText, jobText);
      }
    } else {
      semanticRaw = charNgramCosineSimilarity(workerText, jobText);
    }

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
      engine: summary.engine,
      semanticNormalizeMode: summary.engine === 'multilingual-e5-small' ? 'affine' : 'nonnegative',
    });

    const minMatch = Number.isFinite(prefs.minimum_match_score) ? prefs.minimum_match_score : 70;
    if (score.matchPercentage < minMatch) {
      continue;
    }

    // Determine if this alert qualifies as a nearby alert
    const isPreferredLoc = prefs.preferred_locations.some(
      (loc) => normalizeLocation(loc) === normalizeLocation(job.location),
    );
    const isWithinNearbyRadius = distanceKm !== null && distanceKm <= (prefs.maximum_distance_km ?? 10);
    const isNearby = Boolean(prefs.nearby_alerts_enabled && (isWithinNearbyRadius || isPreferredLoc));

    if (!isNearby && !prefs.new_job_alerts_enabled) continue;

    const targetLang: LanguageCode = prefs.preferred_language || user.preferredLanguage || 'en';
    const localized = buildMultilingualJobNotification({
      job,
      language: targetLang,
      matchScore: score.matchPercentage,
      distanceKm,
      matchingSkills: score.matchingSkills,
      isNearby,
    });

    const saved = await store.addNotification({
      userId: user.id,
      title: localized.title,
      message: localized.message,
      type: 'job',
      notification_type: localized.category,
      job_id: job.id,
      job_title: job.title,
      employer_name: job.employerName,
      job_location: job.location,
      distance_km: distanceKm,
      salary_min: job.offeredWage,
      salary_max: job.offeredWage,
      required_experience_years: job.requiredExperienceYears,
      vacancies: job.vacancies,
      matching_skills: score.matchingSkills,
      match_score: score.matchPercentage,
      language: targetLang,
      delivery_status: 'delivered_in_app',
      is_nearby: isNearby,
      isSynthetic: Boolean(job.isSynthetic),
    });

    summary.notificationsCreated += 1;
    if (isNearby) summary.nearbyAlertsCreated += 1;

    // Emit instant SSE update to connected clients
    emitNotificationEvent(user.id, saved);

    // Dispatch Web Push only when enabled, subscribed, and VAPID configured
    if (prefs.push_enabled) {
      const pushStatus = await sendWebPushIfConfigured(user.id, saved);
      if (pushStatus === 'delivered_push') {
        summary.pushDelivered += 1;
        await store.updateNotificationDelivery(saved.id, 'delivered_push');
      } else if (pushStatus === 'failed') {
        summary.pushFailed += 1;
        await store.updateNotificationDelivery(saved.id, 'failed');
      }
    }
  }

  return summary;
}

export async function dispatchApplicationStatusNotification(params: {
  workerUserId: string;
  status: string;
  jobId: string;
  jobTitle: string;
  employerName: string;
}): Promise<NotificationRecord> {
  const user = store.findUserById(params.workerUserId);
  const prefs = store.getNotificationPreferences(params.workerUserId, user?.preferredLanguage ?? 'en');
  const lang: LanguageCode = prefs.preferred_language || user?.preferredLanguage || 'en';
  const copy = buildMultilingualStatusNotification({
    status: params.status,
    jobTitle: params.jobTitle,
    employerName: params.employerName,
    language: lang,
  });

  const saved = await store.addNotification({
    userId: params.workerUserId,
    title: copy.title,
    message: copy.message,
    type: 'application',
    notification_type: copy.category,
    job_id: params.jobId,
    job_title: params.jobTitle,
    employer_name: params.employerName,
    language: lang,
    delivery_status: 'delivered_in_app',
  });
  emitNotificationEvent(params.workerUserId, saved);

  if (prefs.push_enabled) {
    const pushStatus = await sendWebPushIfConfigured(params.workerUserId, saved);
    if (pushStatus !== 'delivered_in_app') {
      await store.updateNotificationDelivery(saved.id, pushStatus);
    }
  }
  return saved;
}

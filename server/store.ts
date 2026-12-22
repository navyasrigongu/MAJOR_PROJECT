import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { MongoClient, type Db } from 'mongodb';
import { DEFAULT_RANKING_WEIGHTS } from '../shared/math.ts';
import { generateSyntheticDataset } from '../shared/syntheticData.ts';
import { DEFAULT_MIN_MATCH_SCORE } from '../shared/notifications.ts';
import type {
  ApplicationRecord,
  EmployerProfile,
  EvaluationMetricsResult,
  JobEmbeddingRecord,
  JobPosting,
  LanguageCode,
  NotificationAnalytics,
  NotificationPreferencesRecord,
  NotificationRecord,
  PushSubscriptionRecord,
  RankingWeights,
  SavedJobRecord,
  StorageEngine,
  UserRecord,
  WorkerProfile,
} from '../shared/types.ts';
import { hashPassword } from './auth.ts';
import { config, hasMongoUri } from './config.ts';

interface StoreState {
  users: UserRecord[];
  workerProfiles: WorkerProfile[];
  employers: EmployerProfile[];
  jobs: JobPosting[];
  applications: ApplicationRecord[];
  savedJobs: SavedJobRecord[];
  notifications: NotificationRecord[];
  notificationPreferences: NotificationPreferencesRecord[];
  pushSubscriptions: PushSubscriptionRecord[];
  jobEmbeddings: JobEmbeddingRecord[];
  evaluationResults: EvaluationMetricsResult[];
  rankingWeights: RankingWeights;
  adminClaimHash: string | null;
}

const DEMO_DATA_FILE = path.resolve(process.cwd(), 'server', 'data', 'demo-store.json');

function createSeededDemoState(): StoreState {
  const { employers, jobs, workers } = generateSyntheticDataset(42);
  const now = '2026-01-15T09:00:00.000Z';

  // Fixed predictable demo accounts (clearly labelled Demo Mode only, never admin!)
  const demoWorkerUser: UserRecord = {
    id: 'usr-worker-demo',
    email: 'worker@demo.kaamsaathi.local',
    name: 'Ravi Kumar (Demo)',
    role: 'worker',
    preferredLanguage: 'en',
    passwordHash: hashPassword('WorkerDemo123!'),
    verified: true,
    isSynthetic: true,
    createdAt: now,
    updatedAt: now,
  };

  const demoEmployerUser: UserRecord = {
    id: 'usr-emp-syn-003',
    email: 'employer@demo.kaamsaathi.local',
    name: 'Cyberabad Swift Logistics (Demo)',
    role: 'employer',
    preferredLanguage: 'en',
    passwordHash: hashPassword('EmployerDemo123!'),
    verified: true,
    isSynthetic: true,
    createdAt: now,
    updatedAt: now,
  };

  const demoWorkerProfile: WorkerProfile = {
    id: 'wrk-demo-001',
    userId: demoWorkerUser.id,
    name: 'Ravi Kumar',
    occupation: 'Driver',
    skills: ['Driving', 'Navigation', 'Vehicle Maintenance'],
    experience_years: 3,
    location: 'Madhapur',
    wage_expectation: 20000,
    language: 'English',
    transcript:
      'I am a driver. I have three years of experience. I live in Madhapur and expect a salary of 20000 rupees per month.',
    extractionProvider: 'demo-vocabulary',
    isSynthetic: true,
    createdAt: now,
    updatedAt: now,
  };

  const sampleApplication: ApplicationRecord = {
    id: 'app-syn-001',
    jobId: 'job-demo-showcase-001',
    jobTitle: 'Delivery Rider',
    employerId: employers[2].id,
    employerName: employers[2].companyName,
    workerUserId: demoWorkerUser.id,
    workerProfileId: demoWorkerProfile.id,
    workerName: 'Ravi Kumar',
    workerOccupation: 'Driver',
    workerExperience: 3,
    workerLocation: 'Madhapur',
    workerExpectedWage: 20000,
    workerSkills: ['Driving', 'Navigation'],
    status: 'Under Review',
    matchPercentage: 83,
    notes: 'Synthetic demonstration application for workflow preview.',
    isSynthetic: true,
    createdAt: now,
    updatedAt: now,
  };

  const welcomeNotification: NotificationRecord = {
    id: 'ntf-syn-001',
    userId: demoWorkerUser.id,
    title: 'Welcome to Kaam Saathi',
    message: 'Your synthetic demonstration worker profile is ready. You can also record your own voice profile anytime.',
    type: 'system',
    notification_type: 'system',
    language: 'en',
    delivery_status: 'delivered_in_app',
    read: false,
    read_at: null,
    isSynthetic: true,
    createdAt: now,
  };

  const demoJobAlertNotification: NotificationRecord = {
    id: 'ntf-syn-job-001',
    userId: demoWorkerUser.id,
    title: 'New Job Near Your Location!',
    message:
      'New job available! A Delivery Rider position (Delivery Rider) at Cyberabad Swift Logistics matching your Driving skills is available in Gachibowli (4.6 km away) with a monthly salary of ₹20,000. Match score: 83%.',
    type: 'job',
    notification_type: 'nearby_job',
    job_id: 'job-demo-showcase-001',
    job_title: 'Delivery Rider',
    employer_name: employers[2].companyName,
    job_location: 'Gachibowli',
    distance_km: 4.6,
    salary_min: 20000,
    salary_max: 20000,
    required_experience_years: 1,
    vacancies: jobs[0]?.vacancies ?? 3,
    matching_skills: ['Driving', 'Navigation'],
    match_score: 83,
    language: 'en',
    delivery_status: 'delivered_in_app',
    is_nearby: true,
    read: false,
    read_at: null,
    isSynthetic: true,
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
  };

  const demoPrefs: NotificationPreferencesRecord = {
    worker_id: demoWorkerUser.id,
    preferred_language: 'en',
    preferred_locations: ['Madhapur', 'Gachibowli', 'Kondapur'],
    preferred_job_categories: ['Driver', 'Delivery Rider'],
    maximum_distance_km: 10,
    minimum_salary: 15000,
    minimum_match_score: DEFAULT_MIN_MATCH_SCORE,
    push_enabled: false,
    nearby_alerts_enabled: true,
    new_job_alerts_enabled: true,
    audio_enabled: true,
    notification_frequency: 'instant',
    manual_location: 'Madhapur',
    updated_at: now,
  };

  const employerNotification: NotificationRecord = {
    id: 'ntf-syn-002',
    userId: demoEmployerUser.id,
    title: 'New Application Received',
    message: 'Ravi Kumar applied for Delivery Rider (Gachibowli).',
    type: 'application',
    read: false,
    createdAt: now,
  };

  // Seed lightweight user records for other synthetic employers (locked login)
  const syntheticEmployerUsers: UserRecord[] = employers
    .filter((e) => e.userId !== demoEmployerUser.id)
    .map((e, idx) => ({
      id: e.userId,
      email: `employer-${idx + 1}@synthetic.kaamsaathi.local`,
      name: e.companyName,
      role: 'employer',
      preferredLanguage: 'en',
      passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
      verified: e.verified,
      isSynthetic: true,
      createdAt: now,
      updatedAt: now,
    }));

  return {
    users: [demoWorkerUser, demoEmployerUser, ...syntheticEmployerUsers],
    workerProfiles: [demoWorkerProfile, ...workers],
    employers,
    jobs,
    applications: [sampleApplication],
    savedJobs: [],
    notifications: [demoJobAlertNotification, welcomeNotification, employerNotification],
    notificationPreferences: [demoPrefs],
    pushSubscriptions: [],
    jobEmbeddings: [],
    evaluationResults: [],
    rankingWeights: { ...DEFAULT_RANKING_WEIGHTS },
    adminClaimHash: null,
  };
}

class DataStore {
  private state: StoreState;
  private mongoClient: MongoClient | null = null;
  private mongoDb: Db | null = null;
  public engine: StorageEngine = 'local-demo-store';

  constructor() {
    this.state = createSeededDemoState();
    this.loadLocalDiskIfExists();
  }

  private loadLocalDiskIfExists(): void {
    try {
      if (fs.existsSync(DEMO_DATA_FILE)) {
        const raw = fs.readFileSync(DEMO_DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<StoreState>;
        if (parsed.users && parsed.jobs && parsed.employers) {
          this.state = {
            ...this.state,
            ...parsed,
            notificationPreferences: parsed.notificationPreferences ?? this.state.notificationPreferences ?? [],
            pushSubscriptions: parsed.pushSubscriptions ?? this.state.pushSubscriptions ?? [],
            rankingWeights: parsed.rankingWeights ?? { ...DEFAULT_RANKING_WEIGHTS },
            adminClaimHash: parsed.adminClaimHash ?? null,
          };
        }
      }
    } catch {
      // Proceed cleanly with in-memory seeded state
    }
  }

  private persistLocal(): void {
    if (this.engine !== 'local-demo-store') return;
    try {
      const dir = path.dirname(DEMO_DATA_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(DEMO_DATA_FILE, JSON.stringify(this.state), 'utf-8');
    } catch {
      // Ignore read-only disk environments gracefully
    }
  }

  public async connect(): Promise<void> {
    if (!hasMongoUri()) {
      this.engine = 'local-demo-store';
      return;
    }
    try {
      const client = new MongoClient(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
      await client.connect();
      const db = client.db('kaam_saathi');
      this.mongoClient = client;
      this.mongoDb = db;
      this.engine = 'mongodb-atlas';

      // Create indexes across collections
      await Promise.all([
        db.collection('users').createIndex({ email: 1 }, { unique: true }),
        db.collection('workerProfiles').createIndex({ userId: 1 }),
        db.collection('employers').createIndex({ userId: 1 }),
        db.collection('jobs').createIndex({ status: 1, occupation: 1, location: 1 }),
        db.collection('applications').createIndex({ jobId: 1, workerUserId: 1 }, { unique: true }),
        db.collection('savedJobs').createIndex({ userId: 1, jobId: 1 }, { unique: true }),
        db.collection('notifications').createIndex({ userId: 1, createdAt: -1 }),
        db.collection('notifications').createIndex(
          { userId: 1, job_id: 1, type: 1 },
          { unique: true, partialFilterExpression: { type: 'job', job_id: { $type: 'string' } } },
        ),
        db.collection('notificationPreferences').createIndex({ worker_id: 1 }, { unique: true }),
        db.collection('pushSubscriptions').createIndex({ subscription_id: 1 }, { unique: true }),
        db.collection('pushSubscriptions').createIndex({ worker_id: 1 }),
        db.collection('jobEmbeddings').createIndex({ jobId: 1, engine: 1 }, { unique: true }),
      ]);

      // Seed initial synthetic data into empty MongoDB database when DEMO_MODE is true
      const jobCount = await db.collection('jobs').countDocuments();
      if (jobCount === 0 && config.demoModeEnv) {
        const seed = createSeededDemoState();
        if (seed.users.length) await db.collection('users').insertMany(seed.users);
        if (seed.employers.length) await db.collection('employers').insertMany(seed.employers);
        if (seed.workerProfiles.length) await db.collection('workerProfiles').insertMany(seed.workerProfiles);
        if (seed.jobs.length) await db.collection('jobs').insertMany(seed.jobs);
        if (seed.applications.length) await db.collection('applications').insertMany(seed.applications);
        if (seed.notifications.length) await db.collection('notifications').insertMany(seed.notifications);
        if (seed.notificationPreferences.length)
          await db.collection('notificationPreferences').insertMany(seed.notificationPreferences);
      }
      // Load snapshot into memory cache for low-latency matching
      await this.syncFromMongo();
    } catch (err) {
      console.error('MongoDB connection failed; using local demonstration store:', err instanceof Error ? err.message : err);
      this.engine = 'local-demo-store';
    }
  }

  private async syncFromMongo(): Promise<void> {
    if (!this.mongoDb) return;
    const [
      users,
      workerProfiles,
      employers,
      jobs,
      applications,
      savedJobs,
      notifications,
      notificationPreferences,
      pushSubscriptions,
      jobEmbeddings,
      evaluationResults,
    ] = await Promise.all([
      this.mongoDb.collection<UserRecord>('users').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<WorkerProfile>('workerProfiles').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<EmployerProfile>('employers').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<JobPosting>('jobs').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<ApplicationRecord>('applications').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<SavedJobRecord>('savedJobs').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<NotificationRecord>('notifications').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<NotificationPreferencesRecord>('notificationPreferences').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<PushSubscriptionRecord>('pushSubscriptions').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<JobEmbeddingRecord>('jobEmbeddings').find({}, { projection: { _id: 0 } }).toArray(),
      this.mongoDb.collection<EvaluationMetricsResult>('evaluationResults').find({}, { projection: { _id: 0 } }).toArray(),
    ]);
    const meta = await this.mongoDb.collection<{ key: string; weights?: RankingWeights; adminClaimHash?: string }>('settings').findOne({ key: 'platform' });
    this.state = {
      users,
      workerProfiles,
      employers,
      jobs,
      applications,
      savedJobs,
      notifications,
      notificationPreferences,
      pushSubscriptions,
      jobEmbeddings,
      evaluationResults,
      rankingWeights: meta?.weights ?? { ...DEFAULT_RANKING_WEIGHTS },
      adminClaimHash: meta?.adminClaimHash ?? null,
    };
  }

  private async mongoUpsert(collection: string, filter: Record<string, unknown>, doc: Record<string, unknown>): Promise<void> {
    if (!this.mongoDb) return;
    await this.mongoDb.collection(collection).updateOne(filter, { $set: doc }, { upsert: true });
  }

  private async mongoDelete(collection: string, filter: Record<string, unknown>): Promise<void> {
    if (!this.mongoDb) return;
    await this.mongoDb.collection(collection).deleteMany(filter);
  }

  // Settings & Admin Claim
  public getRankingWeights(): RankingWeights {
    return { ...this.state.rankingWeights };
  }

  public async setRankingWeights(weights: RankingWeights): Promise<RankingWeights> {
    this.state.rankingWeights = { ...weights };
    this.persistLocal();
    await this.mongoUpsert('settings', { key: 'platform' }, { key: 'platform', weights: this.state.rankingWeights, adminClaimHash: this.state.adminClaimHash });
    return this.getRankingWeights();
  }

  public isAdminClaimed(): boolean {
    return Boolean(this.state.adminClaimHash);
  }

  public getAdminClaimHash(): string | null {
    return this.state.adminClaimHash;
  }

  public async setAdminClaimHash(hash: string): Promise<boolean> {
    if (this.state.adminClaimHash) return false;
    this.state.adminClaimHash = hash;
    this.persistLocal();
    await this.mongoUpsert('settings', { key: 'platform' }, { key: 'platform', weights: this.state.rankingWeights, adminClaimHash: hash });
    return true;
  }

  // Users
  public getUsers(): UserRecord[] {
    return this.state.users;
  }

  public findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public findUserById(id: string): UserRecord | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  public async upsertUser(user: UserRecord): Promise<UserRecord> {
    const idx = this.state.users.findIndex((u) => u.id === user.id);
    if (idx >= 0) this.state.users[idx] = user;
    else this.state.users.push(user);
    this.persistLocal();
    await this.mongoUpsert('users', { id: user.id }, user as unknown as Record<string, unknown>);
    return user;
  }

  public async deleteUserData(userId: string): Promise<void> {
    this.state.users = this.state.users.filter((u) => u.id !== userId);
    this.state.workerProfiles = this.state.workerProfiles.filter((p) => p.userId !== userId);
    this.state.savedJobs = this.state.savedJobs.filter((s) => s.userId !== userId);
    this.state.notifications = this.state.notifications.filter((n) => n.userId !== userId);
    this.state.notificationPreferences = this.state.notificationPreferences.filter((p) => p.worker_id !== userId);
    this.state.pushSubscriptions = this.state.pushSubscriptions.filter((s) => s.worker_id !== userId);
    this.state.applications = this.state.applications.filter((a) => a.workerUserId !== userId);
    const empIds = this.state.employers.filter((e) => e.userId === userId).map((e) => e.id);
    this.state.employers = this.state.employers.filter((e) => e.userId !== userId);
    if (empIds.length > 0) {
      this.state.jobs = this.state.jobs.filter((j) => !empIds.includes(j.employerId));
    }
    this.persistLocal();
    await Promise.all([
      this.mongoDelete('users', { id: userId }),
      this.mongoDelete('workerProfiles', { userId }),
      this.mongoDelete('savedJobs', { userId }),
      this.mongoDelete('notifications', { userId }),
      this.mongoDelete('notificationPreferences', { worker_id: userId }),
      this.mongoDelete('pushSubscriptions', { worker_id: userId }),
      this.mongoDelete('applications', { workerUserId: userId }),
      this.mongoDelete('employers', { userId }),
    ]);
  }

  // Worker Profiles
  public getWorkerProfiles(): WorkerProfile[] {
    return this.state.workerProfiles;
  }

  public findWorkerProfileByUserId(userId: string): WorkerProfile | undefined {
    return this.state.workerProfiles.find((p) => p.userId === userId);
  }

  public async upsertWorkerProfile(profile: WorkerProfile): Promise<WorkerProfile> {
    const idx = this.state.workerProfiles.findIndex((p) => p.userId === profile.userId);
    if (idx >= 0) this.state.workerProfiles[idx] = profile;
    else this.state.workerProfiles.unshift(profile);
    this.persistLocal();
    await this.mongoUpsert('workerProfiles', { id: profile.id }, profile as unknown as Record<string, unknown>);
    return profile;
  }

  // Employers
  public getEmployers(): EmployerProfile[] {
    return this.state.employers;
  }

  public findEmployerByUserId(userId: string): EmployerProfile | undefined {
    return this.state.employers.find((e) => e.userId === userId);
  }

  public findEmployerById(id: string): EmployerProfile | undefined {
    return this.state.employers.find((e) => e.id === id);
  }

  public async upsertEmployer(emp: EmployerProfile): Promise<EmployerProfile> {
    const idx = this.state.employers.findIndex((e) => e.id === emp.id);
    if (idx >= 0) this.state.employers[idx] = emp;
    else this.state.employers.unshift(emp);
    this.persistLocal();
    await this.mongoUpsert('employers', { id: emp.id }, emp as unknown as Record<string, unknown>);
    return emp;
  }

  // Jobs
  public getJobs(): JobPosting[] {
    return this.state.jobs;
  }

  public findJobById(id: string): JobPosting | undefined {
    return this.state.jobs.find((j) => j.id === id);
  }

  public async upsertJob(job: JobPosting): Promise<JobPosting> {
    const idx = this.state.jobs.findIndex((j) => j.id === job.id);
    if (idx >= 0) this.state.jobs[idx] = job;
    else this.state.jobs.unshift(job);
    this.persistLocal();
    await this.mongoUpsert('jobs', { id: job.id }, job as unknown as Record<string, unknown>);
    return job;
  }

  public async deleteJob(jobId: string): Promise<void> {
    this.state.jobs = this.state.jobs.filter((j) => j.id !== jobId);
    this.state.savedJobs = this.state.savedJobs.filter((s) => s.jobId !== jobId);
    this.state.applications = this.state.applications.filter((a) => a.jobId !== jobId);
    this.state.jobEmbeddings = this.state.jobEmbeddings.filter((e) => e.jobId !== jobId);
    this.persistLocal();
    await Promise.all([
      this.mongoDelete('jobs', { id: jobId }),
      this.mongoDelete('savedJobs', { jobId }),
      this.mongoDelete('applications', { jobId }),
      this.mongoDelete('jobEmbeddings', { jobId }),
    ]);
  }

  // Applications
  public getApplications(): ApplicationRecord[] {
    return this.state.applications;
  }

  public findApplicationById(id: string): ApplicationRecord | undefined {
    return this.state.applications.find((a) => a.id === id);
  }

  public findDuplicateApplication(jobId: string, workerUserId: string): ApplicationRecord | undefined {
    return this.state.applications.find((a) => a.jobId === jobId && a.workerUserId === workerUserId);
  }

  public async upsertApplication(app: ApplicationRecord): Promise<ApplicationRecord> {
    const idx = this.state.applications.findIndex((a) => a.id === app.id);
    if (idx >= 0) this.state.applications[idx] = app;
    else this.state.applications.unshift(app);
    this.persistLocal();
    await this.mongoUpsert('applications', { id: app.id }, app as unknown as Record<string, unknown>);
    return app;
  }

  // Saved Jobs
  public getSavedJobs(userId: string): SavedJobRecord[] {
    return this.state.savedJobs.filter((s) => s.userId === userId);
  }

  public async toggleSavedJob(userId: string, jobId: string): Promise<boolean> {
    const existing = this.state.savedJobs.findIndex((s) => s.userId === userId && s.jobId === jobId);
    if (existing >= 0) {
      this.state.savedJobs.splice(existing, 1);
      this.persistLocal();
      await this.mongoDelete('savedJobs', { userId, jobId });
      return false;
    }
    const rec: SavedJobRecord = {
      id: `sav-${crypto.randomUUID()}`,
      userId,
      jobId,
      createdAt: new Date().toISOString(),
    };
    this.state.savedJobs.unshift(rec);
    this.persistLocal();
    await this.mongoUpsert('savedJobs', { userId, jobId }, rec as unknown as Record<string, unknown>);
    return true;
  }

  // Notifications
  public getNotifications(userId: string): NotificationRecord[] {
    return this.state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public getUnreadNotificationCount(userId: string): number {
    let count = 0;
    for (const n of this.state.notifications) {
      if (n.userId === userId && !n.read) count += 1;
    }
    return count;
  }

  public findNotificationById(id: string): NotificationRecord | undefined {
    return this.state.notifications.find((n) => n.id === id);
  }

  public hasJobNotification(userId: string, jobId: string): boolean {
    return this.state.notifications.some((n) => n.userId === userId && n.job_id === jobId && n.type === 'job');
  }

  public async addNotification(notification: Omit<NotificationRecord, 'id' | 'read' | 'createdAt'>): Promise<NotificationRecord> {
    if (notification.type === 'job' && notification.job_id && this.hasJobNotification(notification.userId, notification.job_id)) {
      const existing = this.state.notifications.find(
        (n) => n.userId === notification.userId && n.job_id === notification.job_id && n.type === 'job',
      )!;
      return existing;
    }
    const rec: NotificationRecord = {
      id: `ntf-${crypto.randomUUID()}`,
      ...notification,
      delivery_status: notification.delivery_status ?? 'delivered_in_app',
      read: false,
      read_at: null,
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(rec);
    this.persistLocal();
    await this.mongoUpsert('notifications', { id: rec.id }, rec as unknown as Record<string, unknown>);
    return rec;
  }

  public async updateNotificationDelivery(id: string, status: NotificationRecord['delivery_status']): Promise<void> {
    const rec = this.state.notifications.find((n) => n.id === id);
    if (!rec) return;
    rec.delivery_status = status;
    this.persistLocal();
    await this.mongoUpsert('notifications', { id: rec.id }, rec as unknown as Record<string, unknown>);
  }

  public async markNotificationRead(userId: string, notificationId: string): Promise<NotificationRecord | null> {
    const rec = this.state.notifications.find((n) => n.id === notificationId && n.userId === userId);
    if (!rec) return null;
    if (!rec.read) {
      rec.read = true;
      rec.read_at = new Date().toISOString();
      this.persistLocal();
      await this.mongoUpsert('notifications', { id: rec.id }, rec as unknown as Record<string, unknown>);
    }
    return rec;
  }

  public async markNotificationClicked(userId: string, notificationId: string): Promise<NotificationRecord | null> {
    const rec = this.state.notifications.find((n) => n.id === notificationId && n.userId === userId);
    if (!rec) return null;
    const now = new Date().toISOString();
    rec.read = true;
    rec.read_at = rec.read_at ?? now;
    rec.clicked_at = rec.clicked_at ?? now;
    this.persistLocal();
    await this.mongoUpsert('notifications', { id: rec.id }, rec as unknown as Record<string, unknown>);
    return rec;
  }

  public async markNotificationApplied(userId: string, jobId: string): Promise<void> {
    const rec =
      this.state.notifications.find((n) => n.userId === userId && n.job_id === jobId && n.type === 'job') ??
      this.state.notifications.find((n) => n.userId === userId && n.job_id === jobId);
    if (!rec) return;
    const now = new Date().toISOString();
    rec.applied_from_notification = true;
    rec.clicked_at = rec.clicked_at ?? now;
    rec.read = true;
    rec.read_at = rec.read_at ?? now;
    this.persistLocal();
    await this.mongoUpsert('notifications', { id: rec.id }, rec as unknown as Record<string, unknown>);
  }

  public async markNotificationsRead(userId: string): Promise<void> {
    const updated: NotificationRecord[] = [];
    const now = new Date().toISOString();
    for (const n of this.state.notifications) {
      if (n.userId === userId && !n.read) {
        n.read = true;
        n.read_at = now;
        updated.push(n);
      }
    }
    this.persistLocal();
    await Promise.all(updated.map((n) => this.mongoUpsert('notifications', { id: n.id }, n as unknown as Record<string, unknown>)));
  }

  public async deleteNotification(userId: string, notificationId: string): Promise<boolean> {
    const before = this.state.notifications.length;
    this.state.notifications = this.state.notifications.filter((n) => !(n.id === notificationId && n.userId === userId));
    if (this.state.notifications.length === before) return false;
    this.persistLocal();
    await this.mongoDelete('notifications', { id: notificationId, userId });
    return true;
  }

  public async clearReadNotifications(userId: string): Promise<number> {
    const toRemove = this.state.notifications.filter((n) => n.userId === userId && n.read).map((n) => n.id);
    if (toRemove.length === 0) return 0;
    this.state.notifications = this.state.notifications.filter((n) => !(n.userId === userId && n.read));
    this.persistLocal();
    await Promise.all(toRemove.map((id) => this.mongoDelete('notifications', { id, userId })));
    return toRemove.length;
  }

  // Notification Preferences
  public getNotificationPreferences(workerId: string, fallbackLang: LanguageCode = 'en'): NotificationPreferencesRecord {
    const existing = this.state.notificationPreferences.find((p) => p.worker_id === workerId);
    if (existing) return existing;
    const profile = this.findWorkerProfileByUserId(workerId);
    return {
      worker_id: workerId,
      preferred_language: fallbackLang,
      preferred_locations: profile?.location ? [String(profile.location)] : [],
      preferred_job_categories: profile?.occupation ? [String(profile.occupation)] : [],
      maximum_distance_km: 20,
      minimum_salary: profile?.wage_expectation ? Math.round(profile.wage_expectation * 0.8) : null,
      minimum_match_score: DEFAULT_MIN_MATCH_SCORE,
      push_enabled: false,
      nearby_alerts_enabled: true,
      new_job_alerts_enabled: true,
      audio_enabled: true,
      notification_frequency: 'instant',
      detected_lat: null,
      detected_lon: null,
      manual_location: profile?.location ? String(profile.location) : null,
      updated_at: new Date().toISOString(),
    };
  }

  public async upsertNotificationPreferences(prefs: NotificationPreferencesRecord): Promise<NotificationPreferencesRecord> {
    const saved: NotificationPreferencesRecord = { ...prefs, updated_at: new Date().toISOString() };
    const idx = this.state.notificationPreferences.findIndex((p) => p.worker_id === saved.worker_id);
    if (idx >= 0) this.state.notificationPreferences[idx] = saved;
    else this.state.notificationPreferences.push(saved);
    this.persistLocal();
    await this.mongoUpsert('notificationPreferences', { worker_id: saved.worker_id }, saved as unknown as Record<string, unknown>);
    return saved;
  }

  // Push Subscriptions
  public getPushSubscriptionsForWorker(workerId: string): PushSubscriptionRecord[] {
    return this.state.pushSubscriptions.filter(
      (s) => s.worker_id === workerId && s.subscription_status === 'active',
    );
  }

  public async upsertPushSubscription(sub: PushSubscriptionRecord): Promise<PushSubscriptionRecord> {
    const idx = this.state.pushSubscriptions.findIndex(
      (s) => s.worker_id === sub.worker_id && s.device_token_or_endpoint === sub.device_token_or_endpoint,
    );
    if (idx >= 0) {
      this.state.pushSubscriptions[idx] = { ...sub, updated_at: new Date().toISOString() };
    } else {
      this.state.pushSubscriptions.push(sub);
    }
    this.persistLocal();
    const stored = this.state.pushSubscriptions.find(
      (s) => s.worker_id === sub.worker_id && s.device_token_or_endpoint === sub.device_token_or_endpoint,
    )!;
    await this.mongoUpsert('pushSubscriptions', { subscription_id: stored.subscription_id }, stored as unknown as Record<string, unknown>);
    return stored;
  }

  public async markPushSubscriptionStatus(
    subscriptionId: string,
    status: PushSubscriptionRecord['subscription_status'],
  ): Promise<void> {
    const sub = this.state.pushSubscriptions.find((s) => s.subscription_id === subscriptionId);
    if (!sub) return;
    sub.subscription_status = status;
    sub.updated_at = new Date().toISOString();
    this.persistLocal();
    await this.mongoUpsert('pushSubscriptions', { subscription_id: sub.subscription_id }, sub as unknown as Record<string, unknown>);
  }

  public async deletePushSubscription(workerId: string, endpoint?: string): Promise<number> {
    const matching = this.state.pushSubscriptions.filter(
      (s) => s.worker_id === workerId && (!endpoint || s.device_token_or_endpoint === endpoint),
    );
    if (matching.length === 0) return 0;
    this.state.pushSubscriptions = this.state.pushSubscriptions.filter(
      (s) => !(s.worker_id === workerId && (!endpoint || s.device_token_or_endpoint === endpoint)),
    );
    this.persistLocal();
    await Promise.all(
      matching.map((m) => this.mongoDelete('pushSubscriptions', { subscription_id: m.subscription_id })),
    );
    return matching.length;
  }

  // Notification Analytics (real recorded values only — never fabricated)
  public getNotificationAnalytics(vapidConfigured: boolean): NotificationAnalytics {
    const all = this.state.notifications;
    const byLanguage = { en: 0, hi: 0, te: 0 };
    const byCategory: Record<string, number> = {};
    let deliveredInApp = 0;
    let deliveredPush = 0;
    let failedDeliveries = 0;
    let unreadCount = 0;
    let nearbyJobAlerts = 0;
    let clickedCount = 0;
    let applicationsFromNotifications = 0;

    for (const n of all) {
      const lang = n.language === 'hi' || n.language === 'te' ? n.language : 'en';
      byLanguage[lang] += 1;
      const cat = n.notification_type ?? n.type ?? 'system';
      byCategory[cat] = (byCategory[cat] || 0) + 1;
      if (n.delivery_status === 'delivered_push') deliveredPush += 1;
      else if (n.delivery_status === 'failed') failedDeliveries += 1;
      else deliveredInApp += 1;
      if (!n.read) unreadCount += 1;
      if (n.is_nearby || n.notification_type === 'nearby_job') nearbyJobAlerts += 1;
      if (n.clicked_at) clickedCount += 1;
      if (n.applied_from_notification) applicationsFromNotifications += 1;
    }

    const totalGenerated = all.length;
    const activePushSubscriptions = this.state.pushSubscriptions.filter(
      (s) => s.subscription_status === 'active',
    ).length;

    return {
      totalGenerated,
      deliveredInApp,
      deliveredPush,
      failedDeliveries,
      unreadCount,
      nearbyJobAlerts,
      clickedCount,
      clickThroughRate: totalGenerated > 0 ? Number(((clickedCount / totalGenerated) * 100).toFixed(1)) : 0,
      applicationsFromNotifications,
      byLanguage,
      byCategory,
      activePushSubscriptions,
      vapidConfigured,
    };
  }

  // Job Embeddings Cache
  public getJobEmbedding(jobId: string, engine: string): JobEmbeddingRecord | undefined {
    return this.state.jobEmbeddings.find((e) => e.jobId === jobId && e.engine === engine);
  }

  public async upsertJobEmbedding(rec: JobEmbeddingRecord): Promise<void> {
    const idx = this.state.jobEmbeddings.findIndex((e) => e.jobId === rec.jobId && e.engine === rec.engine);
    if (idx >= 0) this.state.jobEmbeddings[idx] = rec;
    else this.state.jobEmbeddings.push(rec);
    this.persistLocal();
    await this.mongoUpsert('jobEmbeddings', { jobId: rec.jobId, engine: rec.engine }, rec as unknown as Record<string, unknown>);
  }

  // Evaluation Results
  public getEvaluationResults(): EvaluationMetricsResult[] {
    return this.state.evaluationResults;
  }

  public async addEvaluationResult(res: EvaluationMetricsResult): Promise<EvaluationMetricsResult> {
    const saved: EvaluationMetricsResult = {
      ...res,
      id: res.id || `eval-${crypto.randomUUID()}`,
    };
    this.state.evaluationResults.unshift(saved);
    this.persistLocal();
    await this.mongoUpsert('evaluationResults', { id: saved.id }, saved as unknown as Record<string, unknown>);
    return saved;
  }
}

export const store = new DataStore();

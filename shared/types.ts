export type LanguageCode = 'en' | 'hi' | 'te';
export type LanguageName = 'English' | 'Hindi' | 'Telugu';
export type UserRole = 'worker' | 'employer' | 'admin';

export type Occupation =
  | 'Electrician'
  | 'Plumber'
  | 'Driver'
  | 'Delivery Rider'
  | 'Carpenter'
  | 'Welder'
  | 'Construction Worker'
  | 'Painter'
  | 'Cook'
  | 'Cleaner'
  | 'Security Guard'
  | 'Domestic Worker';

export type HyderabadLocation =
  | 'Madhapur'
  | 'Gachibowli'
  | 'Kondapur'
  | 'Kukatpally'
  | 'Miyapur'
  | 'Ameerpet'
  | 'Secunderabad'
  | 'Uppal'
  | 'LB Nagar'
  | 'Hitech City';

export type JobType = 'Full-time' | 'Part-time' | 'Daily Wage' | 'Contract';

export type ApplicationStatus =
  | 'Applied'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Rejected';

export type AsrProvider = 'whisper' | 'gemini-transcribe' | 'browser-unsupported' | 'none';
export type ExtractionProvider = 'gemini' | 'openai' | 'demo-vocabulary' | 'none';
export type MatchingEngine = 'multilingual-e5-small' | 'gemini-embedding-2' | 'char-ngram-tfidf';
export type StorageEngine = 'mongodb-atlas' | 'local-demo-store';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  passwordHash: string;
  verified?: boolean;
  isSynthetic?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  preferredLanguage: LanguageCode;
  verified?: boolean;
  isSynthetic?: boolean;
  createdAt: string;
}

export interface WorkerProfile {
  id: string;
  userId: string;
  name: string | null;
  occupation: Occupation | string | null;
  skills: string[];
  experience_years: number | null;
  location: HyderabadLocation | string | null;
  wage_expectation: number | null;
  language: LanguageName;
  transcript?: string;
  bio?: string;
  phone?: string;
  availability?: string;
  extractionProvider?: ExtractionProvider;
  isSynthetic?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployerProfile {
  id: string;
  userId: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  location: HyderabadLocation | string;
  industry: string;
  verified: boolean;
  description: string;
  isSynthetic?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JobPosting {
  id: string;
  employerId: string;
  employerName: string;
  title: string;
  occupation: Occupation;
  description: string;
  language: LanguageName;
  requiredSkills: string[];
  requiredExperienceYears: number;
  offeredWage: number;
  location: HyderabadLocation;
  jobType: JobType;
  vacancies: number;
  status: 'active' | 'closed';
  reportedCount?: number;
  reportReasons?: string[];
  isSynthetic?: boolean;
  isDemoShowcase?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RankingWeights {
  alpha: number; // Semantic similarity
  beta: number; // Experience compatibility
  gamma: number; // Location compatibility
  delta: number; // Wage compatibility
}

export interface ScoreBreakdown {
  semanticRaw: number;
  semanticNormalized: number;
  experience: number | null;
  location: number | null;
  wage: number | null;
  distanceKm: number | null;
  weightsUsed: RankingWeights;
  weightsRenormalized: boolean;
  finalScore: number;
  matchPercentage: number;
  matchingSkills: string[];
  engine: MatchingEngine;
}

export interface RankedJob extends JobPosting {
  score: ScoreBreakdown;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  jobTitle: string;
  employerId: string;
  employerName: string;
  workerUserId: string;
  workerProfileId: string;
  workerName: string;
  workerOccupation: string;
  workerExperience: number | null;
  workerLocation: string | null;
  workerExpectedWage: number | null;
  workerSkills: string[];
  status: ApplicationStatus;
  matchPercentage: number;
  notes?: string;
  isSynthetic?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedJobRecord {
  id: string;
  userId: string;
  jobId: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'application' | 'job' | 'verification' | 'system';
  read: boolean;
  createdAt: string;
  // Extended smart job alert fields (optional for backward compatibility)
  notification_type?: NotificationCategory;
  job_id?: string | null;
  job_title?: string | null;
  employer_name?: string | null;
  job_location?: string | null;
  distance_km?: number | null;
  salary_min?: number | null;
  salary_max?: number | null;
  required_experience_years?: number | null;
  vacancies?: number | null;
  matching_skills?: string[];
  match_score?: number | null;
  language?: LanguageCode;
  delivery_status?: NotificationDeliveryStatus;
  read_at?: string | null;
  clicked_at?: string | null;
  applied_from_notification?: boolean;
  is_nearby?: boolean;
  isSynthetic?: boolean;
}

export type NotificationCategory =
  | 'new_job'
  | 'nearby_job'
  | 'application_update'
  | 'interview_alert'
  | 'hiring_confirmation'
  | 'employer_response'
  | 'system';

export type NotificationDeliveryStatus =
  | 'pending'
  | 'delivered_in_app'
  | 'delivered_push'
  | 'failed';

export type NotificationFrequency = 'instant' | 'daily';

export interface NotificationPreferencesRecord {
  worker_id: string;
  preferred_language: LanguageCode;
  preferred_locations: string[];
  preferred_job_categories: string[];
  maximum_distance_km: number | null; // 5, 10, 20, 50, or null for Anywhere
  minimum_salary: number | null;
  minimum_match_score: number; // default 70 (application alert threshold, not a research benchmark)
  push_enabled: boolean;
  nearby_alerts_enabled: boolean;
  new_job_alerts_enabled: boolean;
  audio_enabled: boolean;
  notification_frequency: NotificationFrequency;
  detected_lat?: number | null;
  detected_lon?: number | null;
  manual_location?: string | null;
  updated_at: string;
}

export interface PushSubscriptionRecord {
  subscription_id: string;
  worker_id: string;
  device_token_or_endpoint: string;
  keys?: {
    p256dh: string;
    auth: string;
  };
  provider: 'web-push' | 'fcm-token';
  subscription_status: 'active' | 'expired' | 'revoked';
  created_at: string;
  updated_at: string;
}

export interface NotificationAnalytics {
  totalGenerated: number;
  deliveredInApp: number;
  deliveredPush: number;
  failedDeliveries: number;
  unreadCount: number;
  nearbyJobAlerts: number;
  clickedCount: number;
  clickThroughRate: number;
  applicationsFromNotifications: number;
  byLanguage: {
    en: number;
    hi: number;
    te: number;
  };
  byCategory: Record<string, number>;
  activePushSubscriptions: number;
  vapidConfigured: boolean;
}

export interface JobEmbeddingRecord {
  jobId: string;
  engine: MatchingEngine;
  modelName: string;
  vector: number[];
  updatedAt: string;
}

export interface SystemStatus {
  mode: 'demo' | 'live';
  demoModeAllowed: boolean;
  storage: StorageEngine;
  providers: {
    asr: { active: AsrProvider; configured: { whisper: boolean; gemini: boolean } };
    extraction: { active: ExtractionProvider; configured: { gemini: boolean; openai: boolean } };
    embedding: { active: MatchingEngine; configured: { e5: boolean; geminiEmbedding: boolean } };
    tts: { active: 'gemini-tts' | 'browser-speech-synthesis'; configured: { gemini: boolean } };
  };
  rankingWeights: RankingWeights;
  adminClaimed: boolean;
  adminEnvConfigured: boolean;
  datasetNote: string;
}

export interface EvaluationDatasetItem {
  id: string;
  referenceTranscript?: string;
  predictedTranscript?: string;
  expectedProfile?: Partial<WorkerProfile>;
  predictedProfile?: Partial<WorkerProfile>;
  relevantJobIds?: string[];
  rankedJobIds?: string[];
  matchingLatencyMs?: number;
  endToEndLatencyMs?: number;
}

export interface EvaluationMetricsResult {
  id?: string;
  label: string;
  itemCount: number;
  wer: number | null;
  cer: number | null;
  profilePrecision: number | null;
  profileRecall: number | null;
  profileF1: number | null;
  precisionAtK: number | null;
  recallAtK: number | null;
  ndcgAtK: number | null;
  mrr: number | null;
  k: number;
  medianMatchingLatencyMs: number | null;
  p95MatchingLatencyMs: number | null;
  medianEndToEndLatencyMs: number | null;
  evaluatedAt: string;
}

export interface ReportedBenchmarkTableRow {
  method: string;
  precisionAt5: number;
  recallAt5: number;
  ndcgAt5: number;
  ndcgAt10: number;
  mrr: number;
  isProposed?: boolean;
  isOracle?: boolean;
}

export interface ReportedLanguageRow {
  method: string;
  English: number;
  Hindi: number;
  Telugu: number;
  isProposed?: boolean;
  isOracle?: boolean;
}

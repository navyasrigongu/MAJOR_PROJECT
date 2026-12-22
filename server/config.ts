import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral in-memory fallback when JWT_SECRET is not set in environment
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  demoModeEnv: (process.env.DEMO_MODE ?? 'true').toLowerCase() !== 'false',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || ephemeralJwtSecret,
  asrApiUrl: (process.env.ASR_API_URL || '').trim(),
  asrApiKey: (process.env.ASR_API_KEY || '').trim(),
  embeddingApiUrl: (process.env.EMBEDDING_API_URL || '').trim(),
  embeddingApiKey: (process.env.EMBEDDING_API_KEY || '').trim(),
  adminPasscode: (process.env.ADMIN_PASSCODE || '').trim(),
  vapidPublicKey: (process.env.VAPID_PUBLIC_KEY || '').trim(),
  vapidPrivateKey: (process.env.VAPID_PRIVATE_KEY || '').trim(),
  vapidSubject: (process.env.VAPID_SUBJECT || '').trim() || 'mailto:notifications@kaamsaathi.local',
};

export function hasGeminiKey(): boolean {
  return config.geminiApiKey.length > 0 && config.geminiApiKey !== 'MY_GEMINI_API_KEY';
}

export function hasOpenAiKey(): boolean {
  return config.openaiApiKey.length > 0;
}

export function hasWhisperEndpoint(): boolean {
  return config.asrApiUrl.startsWith('http://') || config.asrApiUrl.startsWith('https://');
}

export function hasEmbeddingEndpoint(): boolean {
  return config.embeddingApiUrl.startsWith('http://') || config.embeddingApiUrl.startsWith('https://');
}

export function hasMongoUri(): boolean {
  return config.mongodbUri.startsWith('mongodb://') || config.mongodbUri.startsWith('mongodb+srv://');
}

export function hasVapidKeys(): boolean {
  return config.vapidPublicKey.length > 0 && config.vapidPrivateKey.length > 0;
}

export function isAllowedExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

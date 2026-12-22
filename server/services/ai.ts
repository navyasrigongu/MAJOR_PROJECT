import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  extractProfileFromTranscriptVocabulary,
  languageCodeToName,
  normalizeLocation,
  normalizeOccupation,
} from '../../shared/math.ts';
import type {
  AsrProvider,
  ExtractionProvider,
  LanguageCode,
  MatchingEngine,
  WorkerProfile,
} from '../../shared/types.ts';
import {
  config,
  hasEmbeddingEndpoint,
  hasGeminiKey,
  hasOpenAiKey,
  hasWhisperEndpoint,
  isAllowedExternalUrl,
} from '../config.ts';

// Shared server-side Gemini client (default API version for text/JSON)
const ai = hasGeminiKey()
  ? new GoogleGenAI({
      apiKey: config.geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

// Dedicated v1beta audio client required for gemini-3.5-transcribe & gemini-3.8-flash-lite-tts
const audioAi = hasGeminiKey()
  ? new GoogleGenAI({
      apiKey: config.geminiApiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

export const ExtractedProfileSchema = z.object({
  name: z.string().min(1).max(80).nullable(),
  occupation: z.string().min(1).max(80).nullable(),
  skills: z.array(z.string().min(1).max(60)).max(12),
  experience_years: z.number().min(0).max(60).nullable(),
  location: z.string().min(1).max(80).nullable(),
  wage_expectation: z.number().min(500).max(500000).nullable(),
  language: z.enum(['English', 'Hindi', 'Telugu']),
});

export function getActiveProviders(): {
  asr: AsrProvider;
  extraction: ExtractionProvider;
  embedding: MatchingEngine;
  tts: 'gemini-tts' | 'browser-speech-synthesis';
} {
  const asr: AsrProvider = hasWhisperEndpoint()
    ? 'whisper'
    : hasGeminiKey()
      ? 'gemini-transcribe'
      : 'none';
  const extraction: ExtractionProvider = hasOpenAiKey()
    ? 'openai'
    : hasGeminiKey()
      ? 'gemini'
      : 'demo-vocabulary';
  const embedding: MatchingEngine = hasEmbeddingEndpoint()
    ? 'multilingual-e5-small'
    : 'char-ngram-tfidf';
  const tts = hasGeminiKey() ? 'gemini-tts' : 'browser-speech-synthesis';
  return { asr, extraction, embedding, tts };
}

function l2Normalize(vec: number[]): number[] {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

const TELUGU_SCRIPT_RE = /[\u0C00-\u0C7F]/;
const DEVANAGARI_SCRIPT_RE = /[\u0900-\u097F]/;

function buildStrictTranscribePrompt(language: LanguageCode): string {
  if (language === 'hi') {
    return 'Transcribe this spoken audio verbatim in Hindi using Devanagari script only. Do not translate into English. Return only the exact transcript text.';
  }
  if (language === 'te') {
    return 'Transcribe this spoken audio verbatim in Telugu using Telugu script only. Do not translate into English. Return only the exact transcript text.';
  }
  return 'Transcribe this spoken audio verbatim in English using Latin alphabet letters only. Do not use any other script. Return only the exact English words spoken.';
}

function buildRetryTranscribePrompt(language: LanguageCode): string {
  if (language === 'hi') {
    return 'The speaker selected Hindi. Transcribe the spoken words faithfully in Hindi (Devanagari script). Do not output Telugu script. Return only the transcript text.';
  }
  if (language === 'te') {
    return 'The speaker selected Telugu. Transcribe the spoken words faithfully in Telugu (Telugu script). Do not output Devanagari script. Return only the transcript text.';
  }
  return 'The speaker selected English and is speaking English (possibly with an Indian accent or Indian place names). Transcribe every spoken word accurately in English using Latin letters only. Do NOT output Telugu or Hindi script. Return only the transcript text.';
}

function hasScriptMismatch(text: string, expected: LanguageCode): boolean {
  const hasTe = TELUGU_SCRIPT_RE.test(text);
  const hasHi = DEVANAGARI_SCRIPT_RE.test(text);
  const hasLatinWords = /[A-Za-z]{2,}/.test(text);
  if (expected === 'en') {
    return hasTe || hasHi;
  }
  if (expected === 'hi') {
    return hasTe || (!hasHi && hasLatinWords);
  }
  if (expected === 'te') {
    return hasHi || (!hasTe && hasLatinWords);
  }
  return false;
}

export async function transcribeAudio(params: {
  base64Audio: string;
  mimeType: string;
  language: LanguageCode;
  preferredProvider?: 'auto' | 'whisper' | 'gemini';
}): Promise<{ transcript: string; provider: AsrProvider; modelLabel: string; latencyMs: number }> {
  const start = Date.now();
  const preferred = params.preferredProvider ?? 'auto';

  // 1. External Whisper large-v3 / large-v3-turbo endpoint if configured
  if ((preferred === 'auto' || preferred === 'whisper') && hasWhisperEndpoint()) {
    if (!isAllowedExternalUrl(config.asrApiUrl)) {
      throw new Error('Configured ASR_API_URL is invalid or blocked.');
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.asrApiKey) headers.Authorization = `Bearer ${config.asrApiKey}`;

    const resp = await fetch(config.asrApiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        audio_base64: params.base64Audio,
        mime_type: params.mimeType,
        language: params.language,
        model: 'whisper-large-v3-turbo',
        task: 'transcribe',
      }),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Whisper ASR service returned HTTP ${resp.status}: ${errText.slice(0, 160)}`);
    }
    const json = (await resp.json()) as { text?: string; transcript?: string };
    const transcript = (json.text ?? json.transcript ?? '').trim();
    if (!transcript) {
      throw new Error('Whisper ASR returned an empty transcript. Please speak clearly and retry.');
    }
    return {
      transcript,
      provider: 'whisper',
      modelLabel: 'Whisper large-v3-turbo (External ASR)',
      latencyMs: Date.now() - start,
    };
  }

  if (preferred === 'whisper') {
    throw new Error('Whisper ASR endpoint (ASR_API_URL) is not configured on the server.');
  }

  // 2. Optional Gemini audio transcription (gemini-3.5-transcribe on v1beta)
  if ((preferred === 'auto' || preferred === 'gemini') && audioAi) {
    const strictPrompt = buildStrictTranscribePrompt(params.language);
    const mimeType = params.mimeType || 'audio/wav';
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: params.base64Audio,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: strictPrompt,
        },
      ],
      store: false,
    });
    let transcript = (interaction.output_text ?? '').trim();
    let modelLabel = 'Gemini 3.5 Transcribe (Optional Gemini Provider)';

    // If the ASR model returned the wrong script (e.g., Telugu script for Indian-accented English),
    // retry once with Gemini 3.5 Flash Lite (minimal thinking) strictly locked to the requested language script.
    if (ai && (!transcript || hasScriptMismatch(transcript, params.language))) {
      const retryPrompt = buildRetryTranscribePrompt(params.language);
      const retry = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: [
          {
            type: 'audio',
            data: params.base64Audio,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: retryPrompt,
          },
        ],
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      const retryText = (retry.output_text ?? '').trim();
      if (retryText) {
        transcript = retryText;
        modelLabel = 'Gemini 3.5 Flash Lite (Language-Locked Audio Transcribe)';
      }
    }

    if (!transcript) {
      throw new Error('Gemini transcription returned empty text. Try recording again closer to the microphone.');
    }
    return {
      transcript,
      provider: 'gemini-transcribe',
      modelLabel,
      latencyMs: Date.now() - start,
    };
  }

  throw new Error(
    'No live speech-to-text provider is configured on the server. Configure ASR_API_URL (Whisper) or GEMINI_API_KEY, or use manual transcript entry / Demo Mode examples.',
  );
}

function parseLooseJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed: unknown = JSON.parse(cleaned || '{}');
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function sanitizeExtractedPayload(
  obj: Record<string, unknown>,
  fallbackLang: 'English' | 'Hindi' | 'Telugu',
): z.infer<typeof ExtractedProfileSchema> {
  const name = typeof obj.name === 'string' && obj.name.trim().length > 0 ? obj.name.trim().slice(0, 80) : null;
  const occupation =
    typeof obj.occupation === 'string' && obj.occupation.trim().length > 0 ? obj.occupation.trim().slice(0, 80) : null;
  const skills = Array.isArray(obj.skills)
    ? obj.skills
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 60))
        .slice(0, 12)
    : [];
  const expNum =
    typeof obj.experience_years === 'number'
      ? obj.experience_years
      : typeof obj.experience_years === 'string' && obj.experience_years.trim() !== ''
        ? Number(obj.experience_years)
        : NaN;
  const experience_years = Number.isFinite(expNum) && expNum >= 0 && expNum <= 60 ? expNum : null;
  const location =
    typeof obj.location === 'string' && obj.location.trim().length > 0 ? obj.location.trim().slice(0, 80) : null;
  const wageNum =
    typeof obj.wage_expectation === 'number'
      ? obj.wage_expectation
      : typeof obj.wage_expectation === 'string' && obj.wage_expectation.trim() !== ''
        ? Number(obj.wage_expectation.replace(/[,₹\s]/g, ''))
        : NaN;
  const wage_expectation = Number.isFinite(wageNum) && wageNum >= 500 && wageNum <= 500000 ? wageNum : null;
  const langRaw = typeof obj.language === 'string' ? obj.language.trim() : '';
  const language: 'English' | 'Hindi' | 'Telugu' =
    langRaw === 'English' || langRaw === 'Hindi' || langRaw === 'Telugu' ? langRaw : fallbackLang;

  return ExtractedProfileSchema.parse({
    name,
    occupation,
    skills,
    experience_years,
    location,
    wage_expectation,
    language,
  });
}

export async function extractWorkerProfile(params: {
  transcript: string;
  preferredLanguage: LanguageCode;
  mode: 'demo' | 'live';
  preferredProvider?: 'auto' | 'gemini' | 'openai';
}): Promise<{
  profile: Omit<WorkerProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
  provider: ExtractionProvider;
  modelLabel: string;
  latencyMs: number;
}> {
  const start = Date.now();
  const preferred = params.preferredProvider ?? 'auto';
  const expectedLang = languageCodeToName(params.preferredLanguage);

  const systemInstruction = `Extract structured informal-sector worker profile JSON with exact keys: name (string|null), occupation (string|null), skills (string[]), experience_years (number|null), location (string|null), wage_expectation (number|null), language ("English"|"Hindi"|"Telugu").
Rules:
- Extract ONLY facts stated in the transcript; return null for missing scalar fields and [] if no skills are stated.
- Convert spoken numbers in English, Hindi, or Telugu into digits.
- Normalize occupation to: Electrician, Plumber, Driver, Delivery Rider, Carpenter, Welder, Construction Worker, Painter, Cook, Cleaner, Security Guard, Domestic Worker (or closest plain term).
- Keep the specific Hyderabad area name in English spelling (e.g., Madhapur, Gachibowli, Kondapur, Kukatpally, Miyapur, Ameerpet, Secunderabad, Uppal, LB Nagar, Hitech City); do NOT replace a neighborhood with "Hyderabad".
- Output canonical English skill terms.
- Return only valid JSON.`;

  // Research-compatible GPT adapter (OpenAI API)
  if ((preferred === 'auto' || preferred === 'openai') && hasOpenAiKey()) {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `${systemInstruction}\nReturn strict JSON with keys: name, occupation, skills, experience_years, location, wage_expectation, language.` },
          { role: 'user', content: `Preferred language hint: ${expectedLang}\nTranscript:\n${params.transcript}` },
        ],
      }),
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`GPT extraction adapter returned HTTP ${resp.status}: ${txt.slice(0, 160)}`);
    }
    const data = (await resp.json()) as { choices?: { message?: { content?: string } }[] };
    const rawJson = data.choices?.[0]?.message?.content?.trim() || '{}';
    const parsed = ExtractedProfileSchema.parse(JSON.parse(rawJson));
    return {
      profile: {
        ...parsed,
        occupation: normalizeOccupation(parsed.occupation) ?? parsed.occupation,
        location: normalizeLocation(parsed.location) ?? parsed.location,
        transcript: params.transcript,
        extractionProvider: 'openai',
      },
      provider: 'openai',
      modelLabel: 'OpenAI GPT Adapter (gpt-4o-mini)',
      latencyMs: Date.now() - start,
    };
  }

  if (preferred === 'openai' && params.mode === 'live') {
    throw new Error('OPENAI_API_KEY is not configured on the server.');
  }

  // Optional free-tier Gemini structured output via Interactions API (flash-lite JSON mode for low latency)
  if ((preferred === 'auto' || preferred === 'gemini') && ai) {
    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: systemInstruction,
      input: `Language: ${expectedLang}\nTranscript: ${params.transcript}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
    });
    const rawText = (interaction.output_text ?? '').trim();
    if (!rawText) {
      throw new Error('Gemini returned empty structured output.');
    }
    const parsed = sanitizeExtractedPayload(parseLooseJsonObject(rawText), expectedLang);
    return {
      profile: {
        ...parsed,
        occupation: normalizeOccupation(parsed.occupation) ?? parsed.occupation,
        location: normalizeLocation(parsed.location) ?? parsed.location,
        transcript: params.transcript,
        extractionProvider: 'gemini',
      },
      provider: 'gemini',
      modelLabel: 'Gemini 3.5 Flash Lite (Optional Gemini Provider)',
      latencyMs: Date.now() - start,
    };
  }

  if (params.mode === 'live') {
    throw new Error(
      'No LLM profile extraction provider is configured in Live Mode. Configure GEMINI_API_KEY or OPENAI_API_KEY on the server, or switch explicitly to Demo Mode.',
    );
  }

  // Demo mode deterministic controlled-vocabulary extraction (never misrepresented as GPT/Gemini)
  const fallbackProfile = extractProfileFromTranscriptVocabulary(params.transcript, params.preferredLanguage);
  return {
    profile: fallbackProfile,
    provider: 'demo-vocabulary',
    modelLabel: 'Controlled Vocabulary Extractor (Demo Mode)',
    latencyMs: Date.now() - start,
  };
}

export async function generateSpeechWav(params: {
  text: string;
  language: LanguageCode;
}): Promise<{ base64Wav: string; mimeType: string; provider: 'gemini-tts' }> {
  if (!audioAi) {
    throw new Error('GEMINI_API_KEY is not configured for server-side TTS.');
  }
  const locale = params.language === 'hi' ? 'hi-IN' : params.language === 'te' ? 'te-IN' : 'en-IN';
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: params.text.slice(0, 700),
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Warm, clear, easy-to-understand voice for informal sector workers',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ language: locale, voice: 'Kore' }],
    },
    store: false,
  });
  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('Gemini TTS did not return audio output.');
  }
  return {
    base64Wav: audio.data,
    mimeType: audio.mime_type || 'audio/wav',
    provider: 'gemini-tts',
  };
}

export async function fetchMultilingualE5Embeddings(
  texts: string[],
  kind: 'query' | 'passage',
): Promise<number[][] | null> {
  if (!hasEmbeddingEndpoint() || !isAllowedExternalUrl(config.embeddingApiUrl)) {
    return null;
  }
  const prefixed = texts.map((t) => `${kind}: ${t}`);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.embeddingApiKey) headers.Authorization = `Bearer ${config.embeddingApiKey}`;

  const resp = await fetch(config.embeddingApiUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      inputs: prefixed,
      model: 'intfloat/multilingual-e5-small',
      pooling: 'mean',
      normalize: true,
    }),
  });
  if (!resp.ok) {
    throw new Error(`Multilingual E5 endpoint returned HTTP ${resp.status}`);
  }
  const json = (await resp.json()) as { embeddings?: number[][] } | number[][];
  const rawVecs = Array.isArray(json) ? json : json.embeddings;
  if (!Array.isArray(rawVecs) || rawVecs.length !== texts.length) {
    throw new Error('Unexpected response format from multilingual-e5-small service.');
  }
  return rawVecs.map((v) => l2Normalize(v));
}

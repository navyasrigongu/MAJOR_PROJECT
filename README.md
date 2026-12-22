# Kaam Saathi – Find Work by Talking

Full-stack, mobile-responsive, Progressive Web App (PWA) implementation of the research paper:

> **“Voice-First AI Job Matching for the Informal Sector Using Multilingual Semantic Matching.”**

Supports **English**, **हिन्दी (Hindi)**, and **తెలుగు (Telugu)** across worker onboarding, voice recording, structured AI profile extraction, hybrid personalized job ranking, employer hiring, admin verification, research analytics, and live evaluation.

## Architecture & Workflow

```text
Worker Voice Input → Language Selection → Speech-to-Text → Editable Transcript
→ LLM Profile Extraction → Structured Worker Profile → Database Storage
→ Multilingual Embeddings → Cosine Similarity → Hybrid Ranking (R = 0.40S + 0.20E + 0.00L + 0.40W)
→ Top-K Job Recommendations → Audio Playback → Job Application → Employer Response
```

## Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React, Vite + `vite-plugin-pwa`
- **Backend:** Node.js, Express 4, Zod validation, `jsonwebtoken` (JWT in JS memory via `Authorization: Bearer`), `crypto.scrypt` password hashing
- **Database:** MongoDB Atlas driver (`server/store.ts`) across 9 collections (`Users`, `WorkerProfiles`, `Employers`, `Jobs`, `Applications`, `SavedJobs`, `Notifications`, `JobEmbeddings`, `EvaluationResults`) with a clearly labelled deterministic **Local Demonstration Store** when `MONGODB_URI` is unset.
- **AI Adapters (`server/services/ai.ts`):**
  - **Speech-to-Text:** External Whisper large-v3-turbo endpoint (`ASR_API_URL`) with optional `gemini-3.5-transcribe` (`v1beta`) fallback.
  - **Profile Extraction:** Optional OpenAI GPT adapter (`OPENAI_API_KEY`), optional Gemini Helium structured JSON output (`GEMINI_API_KEY`), and a clearly labelled **Controlled Vocabulary Extractor** in Demo Mode.
  - **Semantic Embeddings:** External `intfloat/multilingual-e5-small` endpoint (`EMBEDDING_API_URL`) with `"query:"` / `"passage:"` prefixes and vector caching, plus a separately labelled **Character n-gram TF-IDF** fallback.
  - **Text-to-Speech:** Optional server-side `gemini-3.8-flash-lite-tts` returning WAV audio with browser Web Speech API fallback.

## Documented Deviations from Original Research Architecture

1. **Optional Gemini Providers:** When `OPENAI_API_KEY` or `ASR_API_URL` (Whisper) are absent, Gemini models may be used. Outputs are explicitly tagged with their active provider and are never described as Whisper or GPT output.
2. **Embedding Fallback:** If no `intfloat/multilingual-e5-small` service is attached, matching uses character n-gram (3–5) TF-IDF enhanced with the multilingual controlled vocabulary and is clearly labelled `char-ngram-tfidf`.
3. **Missing Optional Fields Policy:** If experience, location, or wage expectation is `null`, that component is excluded and remaining weights are renormalized to sum to 1.00.
4. **Geographical Distance Display:** Distance (Haversine formula in km across 10 Hyderabad localities) is displayed separately because the reported research configuration sets `γ = 0.00`.
5. **Local Demo Persistence:** When `MONGODB_URI` is not configured, records persist to the local demonstration store seeded with deterministic seed 42 (300 workers, 300 jobs).
6. **Reported Benchmarks Disclaimer:** All metrics shown on the Research Analytics page (`NDCG@5: 0.601`, `MRR: 0.772`, `12.6 ms` median latency, etc.) are reported synthetic benchmark results for the character n-gram hybrid method—not live E5 metrics.

## Environment Variables

Copy `.env.example` and configure secrets via your platform secret manager:

- `GEMINI_API_KEY` – optional Gemini free-tier structured extraction / transcription / TTS
- `OPENAI_API_KEY` – optional GPT extraction adapter
- `MONGODB_URI` – optional MongoDB Atlas connection string
- `JWT_SECRET` – optional JWT signing key (uses ephemeral in-memory secret when blank)
- `ASR_API_URL` / `ASR_API_KEY` – optional Whisper large-v3-turbo endpoint
- `EMBEDDING_API_URL` / `EMBEDDING_API_KEY` – optional `intfloat/multilingual-e5-small` endpoint
- `ADMIN_PASSCODE` – optional admin passcode (when unset, first-run Admin Claim locks admin access)
- `DEMO_MODE` – set `true` to enable synthetic demonstration workflows
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` – optional Web Push VAPID keys for background device notifications (generate with `npx web-push generate-vapid-keys`). When unset, real-time in-app notifications via SSE remain active and background push is honestly reported as unconfigured.

## Demo Mode Accounts

Only available in Demo Mode (Admin is never self-registerable):

- **Worker:** `worker@demo.kaamsaathi.local` / `WorkerDemo123!`
- **Employer:** `employer@demo.kaamsaathi.local` / `EmployerDemo123!`
- **Admin:** Set `ADMIN_PASSCODE` in environment or use the first-run **Claim Admin Access** form on `/#/auth` → **Admin**.

## Running & Testing

```bash
npm install
node scripts/generate-icons.mjs   # Regenerate PWA PNG icons
npm test                          # Unit tests (cosine, Haversine, hybrid ranking, metrics, seed-42)
npm run lint                      # TypeScript check
npm run build                     # Production frontend + PWA bundle
npm run dev                       # Full-stack Express + Vite server on port 3000
```

## Privacy & Fairness

- Microphone recording requires explicit user consent.
- Raw voice recordings are not stored on the server.
- Job ranking never uses caste, religion, gender, or unrelated sensitive attributes.
- Workers can delete their personal profile and account data from the Worker Dashboard.

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  RotateCcw,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { HYDERABAD_LOCATIONS, OCCUPATIONS } from '../../shared/math.ts';
import { MULTILINGUAL_VOICE_EXAMPLES } from '../../shared/syntheticData.ts';
import type { WorkerProfile } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { convertBlobTo16kMonoWav } from '../lib/audio.ts';
import { StepProgress } from './LanguageSelectPage.tsx';

export function VoiceProfilePage() {
  const { t, lang, setLang, mode, systemStatus, workerProfile, setWorkerProfile, user, navigate, toast, speak } = useApp();

  const [consent, setConsent] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState(workerProfile?.transcript || '');
  const [transcribing, setTranscribing] = useState(false);
  const [asrLabel, setAsrLabel] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractLabel, setExtractLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [skillsDraft, setSkillsDraft] = useState((workerProfile?.skills || []).join(', '));
  const [draft, setDraft] = useState<WorkerProfile | null>(workerProfile);

  const [showConsentPrompt, setShowConsentPrompt] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    audioUrlRef.current = audioUrl;
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      void audioCtxRef.current?.close();
    };
  }, []);

  const stopVisualizer = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
  };

  const startVisualizer = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const g = canvas.getContext('2d');
        if (!g) return;
        analyser.getByteFrequencyData(data);
        g.clearRect(0, 0, canvas.width, canvas.height);
        const barW = Math.max(4, (canvas.width / data.length) - 4);
        data.forEach((val, idx) => {
          const h = Math.max(6, (val / 255) * (canvas.height - 8));
          const x = idx * (barW + 4);
          const y = (canvas.height - h) / 2;
          g.fillStyle = val > 140 ? '#FBBF24' : '#50C2B8';
          g.fillRect(x, y, barW, h);
        });
        rafRef.current = window.requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // Visualizer is optional enhancement
    }
  };

  const transcribeBlob = async (blob: Blob) => {
    setErrorMsg(null);
    if (blob.size < 200) {
      setErrorMsg('Recorded audio appears empty. Please speak clearly and try again.');
      return;
    }
    setTranscribing(true);
    try {
      const prepared = await convertBlobTo16kMonoWav(blob);
      const res = await apiFetch<{
        transcript: string;
        provider: string;
        modelLabel: string;
        latencyMs: number;
      }>('/api/ai/transcribe', {
        method: 'POST',
        body: JSON.stringify({
          audioBase64: prepared.base64,
          mimeType: prepared.mimeType,
          language: langRef.current,
        }),
      });
      setTranscript(res.transcript);
      setAsrLabel(`${res.modelLabel} · ${res.latencyMs} ms`);
      toast('Audio transcribed successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Speech-to-text failed.';
      setErrorMsg(msg);
      toast('Transcription unavailable — see message below.', 'error');
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async (skipConsentCheck = false) => {
    setErrorMsg(null);
    if (!consent && !skipConsentCheck) {
      setShowConsentPrompt(true);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Your browser does not support MediaRecorder audio capture. Please upload an audio file or type your work details below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const candidateTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const supportedType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateTypes.find((mt) => MediaRecorder.isTypeSupported(mt))
          : undefined;
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stopVisualizer();
        stream.getTracks().forEach((tr) => tr.stop());
        const outType = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: outType });
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        void transcribeBlob(blob);
      };

      recorder.start(250);
      setIsRecording(true);
      setSeconds(0);
      startVisualizer(stream);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (err) {
      const msg =
        err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
          ? 'Microphone permission was denied. Click the lock/site icon in your browser address bar to allow Microphone, or upload an audio file / type below.'
          : err instanceof DOMException && err.name === 'NotFoundError'
            ? 'No microphone was detected on this device. Please upload an audio file or type your details below.'
            : 'Unable to access microphone. Please check browser permissions or upload an audio file.';
      setErrorMsg(msg);
      toast(msg, 'error');
    }
  };

  const handleConfirmConsentAndRecord = () => {
    setConsent(true);
    setShowConsentPrompt(false);
    void startRecording(true);
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(file);
    setAudioUrl(URL.createObjectURL(file));
    void transcribeBlob(file);
  };

  const handleExtractProfile = async () => {
    setErrorMsg(null);
    if (transcript.trim().length < 5) {
      setErrorMsg('Please record audio or enter a short description of your work first.');
      return;
    }
    setExtracting(true);
    try {
      const res = await apiFetch<{
        profile: Omit<WorkerProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;
        provider: string;
        modelLabel: string;
        latencyMs: number;
      }>('/api/ai/extract-profile', {
        method: 'POST',
        body: JSON.stringify({ transcript, language: lang }),
      });

      const now = new Date().toISOString();
      const merged: WorkerProfile = {
        id: workerProfile?.id ?? 'wrk-local-draft',
        userId: user?.id ?? 'guest',
        ...res.profile,
        createdAt: workerProfile?.createdAt ?? now,
        updatedAt: now,
      };
      setDraft(merged);
      setSkillsDraft(merged.skills.join(', '));
      setExtractLabel(`${res.modelLabel} · ${res.latencyMs} ms`);
      toast('Structured worker profile extracted.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Profile extraction failed.';
      setErrorMsg(msg);
      toast(msg, 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleConfirmAndFindJobs = async () => {
    if (!draft) return;
    const cleanedSkills = skillsDraft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalProfile: WorkerProfile = {
      ...draft,
      skills: cleanedSkills,
      transcript,
      updatedAt: new Date().toISOString(),
    };
    setWorkerProfile(finalProfile);

    if (user?.role === 'worker') {
      try {
        const res = await apiFetch<{ profile: WorkerProfile }>('/api/worker/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: finalProfile.name,
            occupation: finalProfile.occupation,
            skills: finalProfile.skills,
            experience_years: finalProfile.experience_years,
            location: finalProfile.location,
            wage_expectation: finalProfile.wage_expectation,
            language: finalProfile.language,
            transcript: finalProfile.transcript,
          }),
        });
        setWorkerProfile(res.profile);
        toast('Profile saved to your account.', 'success');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Saved locally for this session.', 'info');
      }
    }
    navigate('jobs');
  };

  const activeAsrText =
    systemStatus?.providers.asr.active === 'whisper'
      ? 'Whisper large-v3-turbo (External ASR)'
      : systemStatus?.providers.asr.active === 'gemini-transcribe'
        ? 'Gemini 3.5 Transcribe (Optional Gemini Provider)'
        : 'Not configured (manual text / upload available)';

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
      <StepProgress activeStep={2} />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0D201E] dark:text-white">
            {t.voice.title}
          </h1>
          <p className="mt-2 text-sm text-[#47635E] dark:text-[#A7C5BF] max-w-2xl">
            {t.voice.subtitle}
          </p>
        </div>
        <button
          onClick={() => void speak(t.voice.subtitle, lang)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-[#2a4d47] text-sm font-medium text-[#0D201E] dark:text-[#A7C5BF] hover:border-[#50C2B8] shrink-0 cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          <span>{t.languagePage.listenBtn}</span>
        </button>
      </div>

      {/* Consent & Provider Transparency Strip */}
      <div className="rounded-xl bg-white dark:bg-[#19332F]/80 border border-slate-200 dark:border-[#244640] p-4 sm:p-5 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <label className="flex items-start gap-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 w-4 h-4 accent-[#50C2B8]"
          />
          <span>
            <span className="font-semibold text-[#0D201E] dark:text-white">{t.voice.consentTitle}:</span>{' '}
            <span className="text-[#47635E] dark:text-[#A7C5BF]">{t.voice.consentText}</span>
          </span>
        </label>
        <div className="text-xs text-[#47635E] dark:text-[#A7C5BF] shrink-0">
          <span className="font-medium">{t.voice.activeProviderLabel}:</span>{' '}
          <span className="text-[#0E6F68] dark:text-[#50C2B8] font-medium">{activeAsrText}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Recorder & Transcript */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 sm:p-8 flex flex-col items-center text-center">
            {/* Inline Voice Language Selector so users always see which language is active before speaking */}
            <div className="w-full max-w-xs mb-6">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#47635E] dark:text-[#A7C5BF] mb-2">
                Voice Language
              </p>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-200 dark:border-[#244640]">
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'hi', label: 'हिन्दी' },
                    { code: 'te', label: 'తెలుగు' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    disabled={isRecording || transcribing}
                    onClick={() => {
                      setLang(item.code);
                      langRef.current = item.code;
                    }}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                      lang === item.code
                        ? 'bg-[#50C2B8] text-[#0D201E]'
                        : 'text-[#47635E] dark:text-[#A7C5BF] hover:text-[#0D201E] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={transcribing}
              onClick={isRecording ? stopRecording : () => void startRecording()}
              className={`w-28 h-28 rounded-full flex items-center justify-center transition-transform active:scale-95 disabled:opacity-75 cursor-pointer ${
                isRecording
                  ? 'bg-[#FBBF24] text-[#0D201E] ring-8 ring-[#FBBF24]/25'
                  : 'bg-[#50C2B8] text-[#0D201E] ring-8 ring-[#50C2B8]/20 hover:bg-[#3eb0a6]'
              }`}
              aria-label={isRecording ? t.voice.stopRecording : t.voice.startRecording}
            >
              {isRecording ? (
                <Square className="w-10 h-10" />
              ) : transcribing ? (
                <Loader2 className="w-10 h-10 animate-spin" />
              ) : (
                <Mic className="w-11 h-11" />
              )}
            </button>

            <button
              type="button"
              disabled={transcribing}
              onClick={isRecording ? stopRecording : () => void startRecording()}
              className="mt-5 text-base font-semibold text-[#0D201E] dark:text-white hover:text-[#0E6F68] dark:hover:text-[#50C2B8] transition-colors cursor-pointer"
            >
              {isRecording ? t.voice.stopRecording : transcribing ? 'Transcribing audio...' : t.voice.tapAndSpeak}
            </button>
            <p className="mt-1 font-mono text-lg tabular-nums text-[#0E6F68] dark:text-[#50C2B8]">
              {formatTimer(seconds)}
            </p>
            <p className="mt-1 text-xs text-[#47635E] dark:text-[#A7C5BF]">
              {isRecording
                ? 'Tap the yellow button when you finish speaking.'
                : transcribing
                  ? 'Converting your speech to text...'
                  : consent
                    ? 'Microphone ready — tap the circle to start speaking.'
                    : 'Tap the circle — you will be asked once for consent.'}
            </p>

            {/* Live Waveform Canvas */}
            <canvas
              ref={canvasRef}
              width={360}
              height={52}
              className="mt-4 w-full max-w-sm h-12 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E]"
              aria-hidden="true"
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {audioBlob && (
                <button
                  type="button"
                  onClick={() => {
                    if (audioUrl) URL.revokeObjectURL(audioUrl);
                    setAudioUrl(null);
                    setAudioBlob(null);
                    setSeconds(0);
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium text-[#0D201E] dark:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.voice.reRecord}
                </button>
              )}
              <label className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#2a4d47] text-xs font-medium text-[#0D201E] dark:text-white hover:border-[#50C2B8] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.voice.uploadAudio}</span>
                <input type="file" accept="audio/*" onChange={handleUploadAudio} className="sr-only" />
              </label>
            </div>

            {audioUrl && (
              <div className="mt-5 w-full">
                <audio controls src={audioUrl} className="w-full h-10" />
              </div>
            )}

            {transcribing && (
              <p className="mt-4 text-sm text-[#0E6F68] dark:text-[#50C2B8]">
                Preprocessing 16 kHz mono audio &amp; transcribing...
              </p>
            )}
            {asrLabel && (
              <p className="mt-3 text-xs text-[#47635E] dark:text-[#A7C5BF]">
                Transcribed by: {asrLabel}
              </p>
            )}
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-xl p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-sm text-red-800 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Editable Transcript */}
          <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-4">
            <label className="block">
              <span className="text-sm font-semibold text-[#0D201E] dark:text-white">
                {t.voice.transcriptLabel}
              </span>
              <textarea
                rows={4}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={t.voice.transcriptPlaceholder}
                className="mt-2 w-full rounded-xl p-3.5 bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white leading-relaxed"
              />
            </label>

            <button
              type="button"
              onClick={() => void handleExtractProfile()}
              disabled={extracting || transcribing}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold hover:bg-[#3eb0a6] disabled:opacity-70 transition-colors cursor-pointer"
            >
              {extracting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{extracting ? t.voice.generating : t.voice.generateProfile}</span>
            </button>

            <div className="pt-3 border-t border-slate-200 dark:border-[#244640]">
              <p className="text-xs font-medium text-[#47635E] dark:text-[#A7C5BF] mb-2.5">
                {t.voice.examplesHeading} {mode === 'demo' ? '(Demo Mode)' : '(Reference Samples)'}
              </p>
              <div className="space-y-2">
                {MULTILINGUAL_VOICE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.code}
                    type="button"
                    onClick={() => {
                      setTranscript(ex.text);
                      setErrorMsg(null);
                    }}
                    className="w-full text-left p-3 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-200 dark:border-[#244640] hover:border-[#50C2B8] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[#0E6F68] dark:text-[#50C2B8]">
                      {ex.language} · {ex.label}
                    </p>
                    <p className="mt-1 text-xs text-[#0D201E] dark:text-white/90 line-clamp-2">
                      {ex.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Structured Worker Profile Card */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#244640] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#0D201E] dark:text-white">
                  Structured Worker Profile
                </h2>
                <p className="mt-1 text-xs text-[#47635E] dark:text-[#A7C5BF]">
                  Missing fields remain null and are never invented. Review and edit before matching.
                </p>
              </div>
              {draft && <CheckCircle2 className="w-5 h-5 text-[#50C2B8] shrink-0" />}
            </div>

            {extractLabel && (
              <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                Extractor: {extractLabel}
              </p>
            )}

            {extracting ? (
              <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Extracting profile">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="space-y-2">
                      <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#244640]" />
                      <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-[#0D201E]" />
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="h-3 w-36 rounded bg-slate-200 dark:bg-[#244640]" />
                  <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-[#0D201E]" />
                </div>
                <div className="h-12 w-full rounded-xl bg-slate-200 dark:bg-[#244640]" />
              </div>
            ) : !draft ? (
              <div className="py-12 text-center border border-dashed border-slate-300 dark:border-[#2a4d47] rounded-xl">
                <p className="text-sm text-[#47635E] dark:text-[#A7C5BF]">
                  Record audio or choose a transcript example, then select &ldquo;{t.voice.generateProfile}&rdquo;.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Name (optional)</span>
                    <input
                      type="text"
                      value={draft.name ?? ''}
                      placeholder="Not stated (null)"
                      onChange={(e) => setDraft({ ...draft, name: e.target.value || null })}
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Occupation</span>
                    <select
                      value={draft.occupation ?? ''}
                      onChange={(e) => setDraft({ ...draft, occupation: e.target.value || null })}
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white"
                    >
                      <option value="">Not specified (null)</option>
                      {OCCUPATIONS.map((occ) => (
                        <option key={occ} value={occ}>
                          {occ}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Experience (years)</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={draft.experience_years ?? ''}
                      placeholder="Not stated (null)"
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          experience_years: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm font-mono tabular-nums text-[#0D201E] dark:text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Location (Hyderabad)</span>
                    <select
                      value={draft.location ?? ''}
                      onChange={(e) => setDraft({ ...draft, location: e.target.value || null })}
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white"
                    >
                      <option value="">Not specified (null)</option>
                      {Object.keys(HYDERABAD_LOCATIONS).map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Expected monthly salary (₹)</span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={draft.wage_expectation ?? ''}
                      placeholder="Not stated (null)"
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          wage_expectation: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm font-mono tabular-nums text-[#0D201E] dark:text-white"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-[#47635E] dark:text-[#A7C5BF]">Detected language</span>
                    <select
                      value={draft.language}
                      onChange={(e) =>
                        setDraft({ ...draft, language: e.target.value as 'English' | 'Hindi' | 'Telugu' })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Telugu">Telugu</option>
                    </select>
                  </label>
                </div>

                <label className="block text-xs">
                  <span className="text-[#47635E] dark:text-[#A7C5BF]">Skills (comma-separated)</span>
                  <input
                    type="text"
                    value={skillsDraft}
                    onChange={(e) => setSkillsDraft(e.target.value)}
                    placeholder="Driving, Navigation"
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-[#F4F7F6] dark:bg-[#0D201E] border border-slate-300 dark:border-[#2a4d47] text-sm text-[#0D201E] dark:text-white"
                  />
                </label>

                <details className="text-xs">
                  <summary className="cursor-pointer font-medium text-[#47635E] dark:text-[#A7C5BF]">
                    View structured JSON output
                  </summary>
                  <pre className="mt-2 p-3 rounded-lg bg-[#0D201E] text-[#50C2B8] font-mono overflow-x-auto text-[11px] leading-relaxed">
                    {JSON.stringify(
                      {
                        name: draft.name,
                        occupation: draft.occupation,
                        skills: skillsDraft.split(',').map((s) => s.trim()).filter(Boolean),
                        experience_years: draft.experience_years,
                        location: draft.location,
                        wage_expectation: draft.wage_expectation,
                        language: draft.language,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>

                <button
                  type="button"
                  onClick={() => void handleConfirmAndFindJobs()}
                  className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#FBBF24] text-[#0D201E] text-sm font-bold hover:bg-[#f5b414] transition-colors cursor-pointer"
                >
                  <span>{t.voice.findJobsBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* One-tap Voice Consent Modal */}
      {showConsentPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#19332F] border border-slate-200 dark:border-[#2a4d47] p-6 space-y-4">
            <h2 className="text-xl font-bold text-[#0D201E] dark:text-white">
              {t.voice.consentTitle}
            </h2>
            <p className="text-sm text-[#47635E] dark:text-[#A7C5BF] leading-relaxed">
              {t.voice.consentText}
            </p>
            <p className="text-xs text-[#0E6F68] dark:text-[#50C2B8]">
              {t.voice.activeProviderLabel}: {activeAsrText}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleConfirmConsentAndRecord}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#50C2B8] text-[#0D201E] text-sm font-semibold hover:bg-[#3eb0a6] cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>Allow &amp; Start Speaking</span>
              </button>
              <button
                type="button"
                onClick={() => setShowConsentPrompt(false)}
                className="min-h-[48px] px-5 rounded-xl border border-slate-300 dark:border-[#2a4d47] text-sm font-medium text-[#0D201E] dark:text-white cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

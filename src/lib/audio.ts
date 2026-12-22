import type { LanguageCode } from '../../shared/types.ts';
import { apiFetch } from './api.ts';

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeWav16kMono(samples: Float32Array, sampleRate = 16000): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function convertBlobTo16kMonoWav(blob: Blob): Promise<{ base64: string; mimeType: string; wavBlob: Blob }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const decodeCtx = new AudioCtx();
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    await decodeCtx.close();

    const targetRate = 16000;
    const targetFrames = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, targetFrames, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);
    const rendered = await offline.startRendering();
    const wavBlob = encodeWav16kMono(rendered.getChannelData(0), targetRate);
    const base64 = await blobToBase64(wavBlob);
    return { base64, mimeType: 'audio/wav', wavBlob };
  } catch {
    // Fallback to raw uploaded blob when browser cannot decode container
    const base64 = await blobToBase64(blob);
    return { base64, mimeType: blob.type || 'audio/webm', wavBlob: blob };
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

let activeAudioEl: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakMultilingual(
  text: string,
  language: LanguageCode,
  useServerTts = false,
): Promise<'gemini-tts' | 'browser-speech-synthesis' | 'unavailable'> {
  stopSpeaking();

  if (useServerTts) {
    try {
      const res = await apiFetch<{ base64Wav: string; mimeType: string }>('/api/ai/tts', {
        method: 'POST',
        body: JSON.stringify({ text, language }),
      });
      const audio = new Audio(`data:${res.mimeType};base64,${res.base64Wav}`);
      activeAudioEl = audio;
      await audio.play();
      return 'gemini-tts';
    } catch {
      // Fall through gracefully to browser Web Speech API
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(text);
    const locale = language === 'hi' ? 'hi-IN' : language === 'te' ? 'te-IN' : 'en-IN';
    utter.lang = locale;
    utter.rate = 0.94;
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase().startsWith(language)) ||
      voices.find((v) => v.lang.toLowerCase().includes('in'));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
    return 'browser-speech-synthesis';
  }
  return 'unavailable';
}

import { signal } from '@preact/signals';
import { soundOn } from './sound';

/** Reads text aloud in Hebrew. Uses the native Android voice in the APK and the browser voice on the web. */
export const voiceOn = signal(true);
export const voiceRate = signal(1);

type NativeTts = {
  speak(o: { text: string; lang: string; rate: number; pitch: number; volume: number; category?: string }): Promise<void>;
  stop(): Promise<void>;
};

let native: NativeTts | null | undefined;

async function nativeTts(): Promise<NativeTts | null> {
  if (native !== undefined) return native;
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return (native = null);
    const mod = await import('@capacitor-community/text-to-speech');
    return (native = mod.TextToSpeech as unknown as NativeTts);
  } catch {
    return (native = null);
  }
}

/** Removes niqqud marks the voice may stumble on, and our display-only symbols. */
export function speakable(text: string): string {
  return text.replace(/[\u0591-\u05C7]/g, '').replace(/[☐_]/g, '').trim();
}

function hebrewVoice(): SpeechSynthesisVoice | undefined {
  if (typeof speechSynthesis === 'undefined') return undefined;
  return speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('he') || v.lang.toLowerCase().startsWith('iw'));
}

export async function speak(text: string): Promise<void> {
  if (!soundOn.value || !voiceOn.value) return;
  const clean = speakable(text);
  if (!clean) return;
  const tts = await nativeTts();
  if (tts) {
    try {
      await tts.stop();
      await tts.speak({ text: clean, lang: 'he-IL', rate: voiceRate.value, pitch: 1.05, volume: 1, category: 'playback' });
    } catch {
      /* A missing Hebrew voice must never break the app. */
    }
    return;
  }
  if (typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'he-IL';
  u.rate = voiceRate.value;
  u.pitch = 1.05;
  const v = hebrewVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

export async function stopSpeaking(): Promise<void> {
  const tts = await nativeTts();
  if (tts) await tts.stop().catch(() => undefined);
  else if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

import { signal } from '@preact/signals';

/** Sound effects are made with Web Audio (no files), so they work offline and weigh nothing. */
export const soundOn = signal(true);

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

type Note = { f: number; t: number; d: number; type?: OscillatorType; v?: number };

const EFFECTS: Record<string, Note[]> = {
  tap: [{ f: 660, t: 0, d: 0.06, type: 'triangle', v: 0.15 }],
  pop: [{ f: 520, t: 0, d: 0.05, type: 'sine' }, { f: 880, t: 0.04, d: 0.08, type: 'sine' }],
  happy: [{ f: 523, t: 0, d: 0.1 }, { f: 659, t: 0.09, d: 0.1 }, { f: 784, t: 0.18, d: 0.16 }],
  soft: [{ f: 392, t: 0, d: 0.12, type: 'sine', v: 0.12 }, { f: 330, t: 0.1, d: 0.16, type: 'sine', v: 0.1 }],
  unlock: [{ f: 523, t: 0, d: 0.08 }, { f: 784, t: 0.08, d: 0.08 }, { f: 1047, t: 0.16, d: 0.24 }]
};

export type Effect = keyof typeof EFFECTS;

export function play(effect: Effect): void {
  if (!soundOn.value) return;
  const ac = audio();
  if (!ac) return;
  const start = ac.currentTime;
  for (const n of EFFECTS[effect] ?? []) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = n.type ?? 'triangle';
    osc.frequency.value = n.f;
    gain.gain.setValueAtTime(0.0001, start + n.t);
    gain.gain.exponentialRampToValueAtTime(n.v ?? 0.18, start + n.t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + n.t + n.d);
    osc.connect(gain).connect(ac.destination);
    osc.start(start + n.t);
    osc.stop(start + n.t + n.d + 0.02);
  }
}

import { now } from './clock';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32

function randomChars(count: number): string {
  const bytes = new Uint8Array(count);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += ALPHABET[b % 32];
  return out;
}

let lastTime = -1;
let lastRandom = '';

/**
 * Sortable unique id (ULID layout: 10 time chars + 16 random chars).
 * Ids made on different devices never clash, which keeps later cloud sync simple.
 */
export function newId(): string {
  const t = now();
  let timePart = '';
  let rest = t;
  for (let i = 0; i < 10; i++) {
    timePart = ALPHABET[rest % 32] + timePart;
    rest = Math.floor(rest / 32);
  }
  let random = randomChars(16);
  if (t === lastTime && random <= lastRandom) random = increment(lastRandom);
  lastTime = t;
  lastRandom = random;
  return timePart + random;
}

function increment(s: string): string {
  const chars = s.split('');
  for (let i = chars.length - 1; i >= 0; i--) {
    const idx = ALPHABET.indexOf(chars[i]);
    if (idx < 31) { chars[i] = ALPHABET[idx + 1]; return chars.join(''); }
    chars[i] = ALPHABET[0];
  }
  return chars.join('');
}

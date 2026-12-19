import type { PasswordHash } from '../data/types';

const ITERATIONS = 150_000;
export const MIN_PASSWORD_LENGTH = 4;

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** The parent password is never stored, only a salted hash. */
export async function hashPassword(password: string, iterations = ITERATIONS): Promise<PasswordHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, iterations);
  return { algo: 'PBKDF2-SHA256', iterations, salt: toB64(salt), hash: toB64(hash) };
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  const hash = await derive(password, fromB64(stored.salt), stored.iterations);
  const expected = fromB64(stored.hash);
  if (hash.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash[i] ^ expected[i];
  return diff === 0;
}

export function passwordProblem(password: string, confirm: string): 'short' | 'mismatch' | null {
  if (password.length < MIN_PASSWORD_LENGTH) return 'short';
  if (password !== confirm) return 'mismatch';
  return null;
}

/**
 * "Forgot password" gate: grown-up arithmetic a young child can't solve quickly.
 * Passing it lets the adult set a new password.
 */
export function makeGrownUpQuestion(rand: () => number = Math.random): { text: string; answer: number } {
  const a = 12 + Math.floor(rand() * 38); // 12..49
  const b = 6 + Math.floor(rand() * 4); // 6..9
  const c = 10 + Math.floor(rand() * 80);
  return { text: `${a} × ${b} + ${c}`, answer: a * b + c };
}

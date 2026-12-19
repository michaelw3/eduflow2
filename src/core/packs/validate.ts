/** Small schema helpers for pack files, so a broken pack fails loudly at build/test time. */
export class PackError extends Error {
  constructor(where: string, message: string) {
    super(`${where}: ${message}`);
  }
}

type Obj = Record<string, unknown>;

export function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function obj(v: unknown, where: string): Obj {
  if (!isObj(v)) throw new PackError(where, 'must be an object');
  return v;
}

export function str(o: Obj, key: string, where: string, opts: { optional?: boolean } = {}): string {
  const v = o[key];
  if (v === undefined && opts.optional) return '';
  if (typeof v !== 'string' || v.trim() === '') throw new PackError(where, `"${key}" must be a non-empty string`);
  return v;
}

export function num(o: Obj, key: string, where: string, opts: { optional?: boolean; min?: number; max?: number } = {}): number {
  const v = o[key];
  if (v === undefined && opts.optional) return NaN;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new PackError(where, `"${key}" must be a number`);
  if (opts.min !== undefined && v < opts.min) throw new PackError(where, `"${key}" must be at least ${opts.min}`);
  if (opts.max !== undefined && v > opts.max) throw new PackError(where, `"${key}" must be at most ${opts.max}`);
  return v;
}

export function bool(o: Obj, key: string, where: string, fallback: boolean): boolean {
  const v = o[key];
  if (v === undefined) return fallback;
  if (typeof v !== 'boolean') throw new PackError(where, `"${key}" must be true or false`);
  return v;
}

export function strList(o: Obj, key: string, where: string, opts: { optional?: boolean; nonEmpty?: boolean } = {}): string[] {
  const v = o[key];
  if (v === undefined && opts.optional) return [];
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new PackError(where, `"${key}" must be a list of strings`);
  if (opts.nonEmpty && v.length === 0) throw new PackError(where, `"${key}" must not be empty`);
  return v as string[];
}

export function color(o: Obj, key: string, where: string): string {
  const v = str(o, key, where);
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new PackError(where, `"${key}" must be a #RRGGBB color`);
  return v;
}

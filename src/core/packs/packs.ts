import { Registry } from '../registry';
import { PackError, num, obj, str } from './validate';

/** Every pack file starts with these fields. */
export interface PackHeader {
  id: string;
  kind: string;
  version: number;
  /** Lower loads first; later packs may override items with the same id. */
  order: number;
  source: string;
}

/**
 * A pack kind knows how to read one kind of pack file (world, subject, game theme...)
 * and merge it into its catalog. New kinds register here; the loader never changes.
 */
export interface PackKind {
  load(raw: Record<string, unknown>, header: PackHeader): void;
  /** Called once after all packs are loaded, to check links between packs. */
  finish?(): void;
  reset(): void;
}

export const packKinds = new Registry<PackKind>('pack kinds');

export function readHeader(raw: unknown, source: string): PackHeader {
  const o = obj(raw, source);
  const header: PackHeader = {
    id: str(o, 'id', source),
    kind: str(o, 'kind', source),
    version: num(o, 'version', source, { min: 1 }),
    order: Number.isFinite(o.order) ? (o.order as number) : 100,
    source
  };
  return header;
}

/**
 * Loads pack files (already parsed JSON) in a stable order and hands each to its kind.
 * Returns the headers of what was loaded.
 */
export function loadPacks(files: Record<string, unknown>): PackHeader[] {
  for (const kind of packKinds.all()) kind.reset();
  const entries = Object.entries(files).map(([source, raw]) => ({ raw, header: readHeader(raw, source) }));
  const seen = new Set<string>();
  for (const { header } of entries) {
    if (seen.has(header.id)) throw new PackError(header.source, `pack id "${header.id}" is used twice`);
    seen.add(header.id);
  }
  entries.sort((a, b) => a.header.order - b.header.order || a.header.id.localeCompare(b.header.id));
  for (const { raw, header } of entries) {
    const kind = packKinds.get(header.kind);
    if (!kind) throw new PackError(header.source, `unknown pack kind "${header.kind}"`);
    kind.load(raw as Record<string, unknown>, header);
  }
  for (const kind of packKinds.all()) kind.finish?.();
  return entries.map((e) => e.header);
}

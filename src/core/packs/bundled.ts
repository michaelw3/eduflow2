/**
 * Every pack.json under /packs is bundled into the app automatically.
 * Adding a pack folder needs no code change.
 */
export const bundledPackFiles: Record<string, unknown> = Object.fromEntries(
  Object.entries(import.meta.glob('../../../packs/**/pack.json', { eager: true, import: 'default' })).map(([path, json]) => [
    path.replace(/^(\.\.\/)+/, ''),
    json
  ])
);

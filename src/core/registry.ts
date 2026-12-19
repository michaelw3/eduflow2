/**
 * A tiny plug-in registry. Subjects, widgets, games, pack kinds and companion renderers
 * all register themselves here by id, so the core never names any of them.
 */
export class Registry<T> {
  private items = new Map<string, T>();
  constructor(readonly name: string) {}

  register(id: string, item: T): void {
    if (this.items.has(id)) throw new Error(`${this.name}: "${id}" is already registered`);
    this.items.set(id, item);
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  require(id: string): T {
    const item = this.items.get(id);
    if (!item) throw new Error(`${this.name}: nothing registered as "${id}"`);
    return item;
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  ids(): string[] {
    return [...this.items.keys()];
  }

  all(): T[] {
    return [...this.items.values()];
  }
}

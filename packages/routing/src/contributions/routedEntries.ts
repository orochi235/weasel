import type { Contribution } from './types';

/** Where a canvas holds an entry: its tool registry, its always-on slot, or beside both, as a preset's contribution. */
export type EntrySlot = 'tool' | 'ambient' | 'contribution';

/** A canvas's entries, by where it holds them. */
export interface EntrySources<T> {
  tools: Readonly<Record<string, T>>;
  contributions: readonly T[];
  ambient: readonly T[];
}

/**
 * The one entry each id routes to, with the slot it came from, in the order the dispatcher walks them. An id in
 * several slots takes its ambient entry, else its contribution, else its tool.
 */
export function routedEntries<T extends Contribution<unknown>>(
  { tools, contributions, ambient }: EntrySources<T>,
): Map<string, { entry: T; slot: EntrySlot }> {
  const out = new Map<string, { entry: T; slot: EntrySlot }>();
  for (const entry of Object.values(tools)) out.set(entry.id, { entry, slot: 'tool' });
  for (const entry of contributions) out.set(entry.id, { entry, slot: 'contribution' });
  for (const entry of ambient) out.set(entry.id, { entry, slot: 'ambient' });
  return out;
}

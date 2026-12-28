import { getOwn } from '@weasel-js/registry';
import type { Contribution, Eligibility } from './types';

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
  const toolById = new Map(Object.values(tools).map((tool) => [tool.id, tool]));
  for (const entry of ambient) {
    const tool = toolById.get(entry.id);
    if (!tool) {
      out.set(entry.id, { entry, slot: 'ambient' });
      continue;
    }
    const eligibility = mergedEligibility(tool.eligibility, entry.eligibility);
    const merged = sameEligibility(entry.eligibility, eligibility) ? entry : { ...entry, eligibility };
    out.set(entry.id, { entry: merged, slot: 'ambient' });
  }
  return out;
}

/** One tool's eligibility as both its registry and its ambient copy declare it: a slot either copy is live in
 *  stays live, so the ambient copy's own `focus: false` cannot undo the registry's. */
function mergedEligibility(a: Eligibility | undefined, b: Eligibility | undefined): Eligibility {
  if (b?.keymap) return { ...b, capabilities: b.capabilities ?? a?.capabilities };
  if (a?.keymap) return { ...a, capabilities: b?.capabilities ?? a.capabilities };
  return { ...a, ...b, ...(a?.focus || b?.focus ? { focus: true } : {}), ...(a?.always || b?.always ? { always: true } : {}) };
}

export function sameEligibility(a: Eligibility | undefined, b: Eligibility): boolean {
  if (!a) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Eligibility>;
  for (const key of keys) if (getOwn<unknown>(a, key) !== getOwn<unknown>(b, key)) return false;
  return true;
}

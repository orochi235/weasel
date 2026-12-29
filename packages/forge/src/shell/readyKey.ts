import { type FromFrame, taggedClone } from '../protocol/messages';

/** A frame's `ready` message: the story's schema, layout, viewport, and the globals it declares. */
export type FrameReady = Extract<FromFrame, { type: 'ready' }>;

/**
 * JSON of `value` in its own key order, a bigint tagged as `stableStringify` tags it. A cycle is tagged too; with
 * `references`, every object met again, shared or a cycle, is written as the number of its first visit instead, so
 * that a graph keys apart from the same contents laid out as a tree, and two cycles apart by their targets.
 */
export function orderedKey(value: unknown, references = false): string {
  const open = new Set<object>();
  const visits = new Map<object, number>();
  const walk = (v: unknown): unknown => {
    if (typeof v === 'bigint') return { $type: 'bigint', value: v.toString() };
    if (v === null || typeof v !== 'object') return v;
    if (references) {
      const first = visits.get(v);
      if (first !== undefined) return { $type: 'reference', value: first };
      visits.set(v, visits.size);
    } else if (open.has(v)) return { $type: 'cycle' };
    open.add(v);
    try {
      return Array.isArray(v) ? v.map(walk) : Object.fromEntries(Object.entries(v).map(([k, m]) => [k, walk(m)]));
    } finally {
      open.delete(v);
    }
  };
  return JSON.stringify(walk(value)) ?? 'undefined';
}

/**
 * The part of a `ready` an instrument is built from; two readies with one key build the same instrument. The schema's
 * key order is its controls' order, a default's Map, Set, RegExp, or buffer contents count, and so does which of its
 * objects are one object: a default sharing one object between two fields is not one holding two equal copies.
 */
export const readyKey = (ready: FrameReady): string =>
  orderedKey(
    taggedClone({ schema: ready.schema, layout: ready.layout, viewport: ready.viewport, globals: ready.globals ?? null }, 'ordered'),
    true,
  );

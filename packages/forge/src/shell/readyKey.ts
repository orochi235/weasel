import { type FromFrame, taggedClone } from '../protocol/messages';

/** A frame's `ready` message: the story's schema, layout, viewport, and the globals it declares. */
export type FrameReady = Extract<FromFrame, { type: 'ready' }>;

/** JSON of `value` in its own key order, a bigint and a cycle tagged as `stableStringify` tags them. */
export function orderedKey(value: unknown): string {
  const open = new Set<object>();
  const walk = (v: unknown): unknown => {
    if (typeof v === 'bigint') return { $type: 'bigint', value: v.toString() };
    if (v === null || typeof v !== 'object') return v;
    if (open.has(v)) return { $type: 'cycle' };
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
 * key order is its controls' order, and a default's Map, Set, RegExp, or buffer contents count.
 */
export const readyKey = (ready: FrameReady): string =>
  orderedKey(taggedClone({ schema: ready.schema, layout: ready.layout, viewport: ready.viewport, globals: ready.globals ?? null }));

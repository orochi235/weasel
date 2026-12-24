/** What every part of a read shares: the frame rate, the warning sink, ids, and the records a binder reads. */
import type { AnimatedShape, AnimatedTransform } from '@weasel-js/svg';
import type { Warn } from '@weasel-js/svg/internal';
import { Warnings } from '@weasel-js/registry';

export interface ReadCtx {
  /** Frames a second. */
  readonly fr: number;
  /** The earliest time, in ms, the clock of the composition being read can show: 0, or before it. */
  readonly start: number;
  readonly warn: Warn;
  /** The fields no vocabulary names, gathered for one warning at the end of the read. */
  readonly unread: Warnings;
  /** Each leaf whose geometry a track moves, by id. */
  readonly shapes: Record<string, AnimatedShape>;
  /** Each group whose transform a track moves, by id. */
  readonly transforms: Record<string, AnimatedTransform>;
  /** Each group faded out at rest because its first frame has no size, by id. */
  readonly concealed: Set<string>;
  /** Every id given out so far. */
  readonly taken: Set<string>;
}

export function createReadCtx(fr: number, warn: Warn): ReadCtx {
  return { fr, start: 0, warn, unread: new Warnings(), shapes: {}, transforms: {}, concealed: new Set(), taken: new Set() };
}

/** `frames` at `fr` frames a second, in ms. */
export const msOf = (frames: number, fr: number): number => (frames / fr) * 1000;

/**
 * An id from `base` that no node of the read has: a track names its node `<id>.<property>`, so a
 * dot becomes `_`, and one taken already gets `#2`, `#3` and on.
 */
export function mintId(ctx: ReadCtx, base: string): string {
  const clean = base.replace(/\./g, '_') || 'node';
  let id = clean;
  for (let n = 2; ctx.taken.has(id); n++) id = `${clean}#${n}`;
  ctx.taken.add(id);
  return id;
}

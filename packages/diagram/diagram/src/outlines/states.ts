/**
 * State-machine figures: the filled dot a machine starts at, the bullseye it
 * ends at, and the bar a fork splits at and a join meets at. A label lays out
 * in a strip under the figure, as an actor's does, never inside it.
 */
import { rectPath } from '@weasel-js/core/math';
import { ellipsePath } from '@weasel-js/geom';
import { figureOver } from './figures';
import type { Bounds, OutlineContext, OutlineDef } from './types';

/** `b` shrunk by `k` about its center. */
function scaled(b: Bounds, k: number): Bounds {
  const w = b.width * k;
  const h = b.height * k;
  return { x: b.x + (b.width - w) / 2, y: b.y + (b.height - h) / 2, width: w, height: h };
}

/** The end state's dot, as a share of its ring. */
const BULLSEYE = 0.55;
/** A bar's thickness across its length, at most. */
const BAR = 6;
/** The share of the height a dot takes over its label strip. */
const DOT_SHARE = 0.5;
/** The share of the height a labeled bar standing up takes over its label strip, as the actor's. */
const TALL_SHARE = 0.75;

/** What a start or end stencil places: a 20px dot over a strip as tall. */
export const STATE_DOT_SIZE = { width: 20, height: 20 / DOT_SHARE };

const start = figureOver({ path: ellipsePath, solid: ellipsePath }, 1, DOT_SHARE);

const end = figureOver({ path: ellipsePath, solid: (b) => ellipsePath(scaled(b, BULLSEYE)) }, 1, DOT_SHARE);

/** A bar along the box's longer side, {@link BAR} thick: across the top of a wide box, over its label strip, and
 *  centered in a tall one, over a strip when it is labeled and the whole height when it is not. */
function barOf({ x, y, width: w, height: h }: Bounds, ctx?: OutlineContext): Bounds {
  if (w >= h) return { x, y, width: w, height: Math.min(BAR, h) };
  const t = Math.min(BAR, w);
  // Never a shorter strip than a box just as wide as it is tall leaves, so widening one to that costs no room.
  const length = ctx?.labeled === true ? Math.max(h * TALL_SHARE, Math.min(BAR, h)) : h;
  return { x: x + (w - t) / 2, y, width: t, height: length };
}

const barPath = (b: Bounds, ctx?: OutlineContext) => {
  const r = barOf(b, ctx);
  return rectPath(r.x, r.y, r.width, r.height);
};

const bar: OutlineDef = {
  path: barPath,
  solid: barPath,
  content: (b, ctx) => {
    const r = barOf(b, ctx);
    return b.width >= b.height || ctx?.labeled === true
      ? { x: b.x, y: r.y + r.height, width: b.width, height: b.y + b.height - (r.y + r.height) }
      : { x: r.x + r.width, y: b.y, width: b.x + b.width - (r.x + r.width), height: b.height };
  },
  boxForContent: (c) => ({ width: Math.max(c.width, c.height + BAR), height: c.height + BAR }),
};

export const STATE_OUTLINES = { start, end, bar };

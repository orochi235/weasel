/**
 * The numbers an arrowhead is cut from, and how a line's shaft and head share
 * its length on screen. The line pass uses this layout to find the head base and shaft cutoff.
 */

/**
 * An arrowhead, set by the shaft it caps: a line is set by its width alone and
 * its head follows, so a wide line is still an arrow rather than a band with a
 * small head poking out of it.
 */
export interface HeadShape {
  /** The head's length, in multiples of half the shaft's width. */
  lenRatio: number;
  /** The most of the line's on-screen length the head may take. */
  maxShare: number;
  /** Half the head's base as a share of its length. The cap shortens a head; it never reshapes it. */
  aspect: number;
}

/** A 16 px head 14 px across on a 4 px shaft, taking at most half the line. */
export const HEAD: HeadShape = { lenRatio: 8, maxShare: 0.5, aspect: 7 / 16 };

/**
 * How far the shaft runs on under the head, as a share of the head's length:
 * enough to close the seam between them. If a bend would show that stretch of
 * the shaft, at its full width, past the triangle, the shaft stops at the base.
 */
export const HEAD_OVERDRAW = 0.1;

/** How far a shaft's corner may stretch along its bisector, in shaft widths, before it is let go for a bevel; a hairpin
 *  would run to infinity. */
export const MITER_LIMIT = 4;

/**
 * The least length and base of a head drawn, in pixels. A smaller one cannot be seen, and its shaft runs to the end at
 * its full width rather than stopping under it.
 */
export const HEAD_MIN_PX = 0.5;

/** The head a shaft carries, in pixels, and the shaft that goes under it. */
export interface HeadSize {
  /** The head's length. */
  headLen: number;
  /** Half the head's base. */
  headHalf: number;
  /** Half the shaft's width: narrowed by whatever the cap took off the head, and to the head's width where the
   *  shaft ends under it. */
  shaftHalf: number;
}

/**
 * The head `shaftHalf` carries on a line `linePx` long on screen. The head is
 * capped at `head.maxShare` of the line, and the shaft narrows by the share
 * the cap took, so a short line is the same arrow drawn smaller rather than a
 * full-width band with a stub on the end. Left out, `linePx` caps nothing.
 */
export function headFor(shaftHalf: number, linePx = Number.POSITIVE_INFINITY, head: HeadShape = HEAD): HeadSize {
  const wanted = shaftHalf * head.lenRatio;
  // A head allowed no share of the line has none, however long the line: 0 · ∞ is no cap to lift.
  const cap = head.maxShare === 0 ? 0 : head.maxShare * linePx;
  const headLen = Math.max(0, Math.min(wanted, cap));
  const headHalf = headLen * head.aspect;
  const shrunk = wanted > 0 ? shaftHalf * (headLen / wanted) : shaftHalf;
  // No wider than the head where the shaft's overdraw under it ends, so the head covers it.
  return { headLen, headHalf, shaftHalf: wanted > 0 ? Math.min(shrunk, headHalf * (1 - HEAD_OVERDRAW)) : shrunk };
}

/** {@link HeadSize}, plus where its shaft stops. */
export interface LineLayout extends HeadSize {
  /** How far back from the tip the shaft stops, as a straight distance in screen pixels. */
  cutPx: number;
}

/**
 * How a run `runPx` long on screen, summed over its segments, splits between shaft and head. A run with no head
 * (`head` null), no length on screen, or a head under half a pixel long or wide runs its shaft to the tip. The line pass lays a run
 * out the same way, with its head length also capped at the visible tip piece’s reach from the tip.
 */
export function layoutLine(shaftHalf: number, runPx: number, head: HeadShape | null): LineLayout {
  if (!head || !(runPx > 0)) return { headLen: 0, headHalf: 0, shaftHalf, cutPx: 0 };
  const size = headFor(shaftHalf, runPx, head);
  if (size.headLen < HEAD_MIN_PX || 2 * size.headHalf < HEAD_MIN_PX) return { headLen: 0, headHalf: 0, shaftHalf, cutPx: 0 };
  return { ...size, cutPx: size.headLen * (1 - HEAD_OVERDRAW) };
}

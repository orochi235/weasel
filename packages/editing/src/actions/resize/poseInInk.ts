import { isNoInkExtents, type InkExtents } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { ResizeAnchor } from '@weasel-js/routing';

/** The pose box whose ink fills `ink`, the side `anchor` holds staying where
 *  `ink` has it. An `ink` too narrow to hold its own extents, as one dragged
 *  close to its anchored side is, gives a flat pose rather than a flipped one.
 *  An `ink` with no extent faces the way `start` does. */
export function poseInInk(ink: Bounds, e: InkExtents, anchor: ResizeAnchor, start: Bounds): Bounds {
  if (isNoInkExtents(e)) return ink;
  const x = axis(ink.x, ink.width, anchor.x, start.width, e.left, e.right);
  const y = axis(ink.y, ink.height, anchor.y, start.height, e.top, e.bottom);
  return { x: x.at, y: y.at, width: x.extent, height: y.extent };
}

/** One axis, whose ink reaches `less` past the pose's lesser side and `more` past its greater one. */
function axis(at: number, extent: number, side: ResizeAnchor['x'], start: number, less: number, more: number): { at: number; extent: number } {
  const flipped = (extent || start) < 0;
  const size = Math.abs(extent) - less - more;
  if (size > 0) return { at: flipped ? at - more : at + less, extent: flipped ? -size : size };
  if (side === 'free') return { at: at + (extent + less - more) / 2, extent: 0 };
  const held = side === 'min' ? at : at + extent;
  const holdsLesser = (side === 'min') !== flipped;
  return { at: holdsLesser ? held + less : held - more, extent: 0 };
}

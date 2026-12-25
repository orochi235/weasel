/** The box of a glyph outline, kept for the next glyph drawn from the same data. */
import { boundsOfPaths, pathFromD } from '@weasel-js/geom';
import type { InkReach } from './inkReach';

// Keyed by the outline data itself, so a face registered again cannot serve another's box.
const CACHE_LIMIT = 4096;
const boxes = new Map<string, InkReach | null>();

/** The box of `d`, a glyph's em-space outline, in ems about its pen; `null` where it draws nothing. Shared: not the
 *  caller's to write to. */
export function outlineBox(d: string): Readonly<InkReach> | null {
  let box = boxes.get(d);
  if (box !== undefined) return box;
  const b = boundsOfPaths([pathFromD(d)]);
  box = b && { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
  if (boxes.size >= CACHE_LIMIT) boxes.clear();
  boxes.set(d, box);
  return box;
}

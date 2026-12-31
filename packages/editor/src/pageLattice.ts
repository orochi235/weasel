import {
  pageAt, pageHolding, pageIdOf, pageOfBounds, pasteboardOn, type PlacedPage, type SnapCollect,
} from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';

type Point = { x: number; y: number };

/** `q`'s points and boxes in the camera's world, where the pages are, out of the parallax plane it runs in. */
function toCamera({ plane }: SnapCollect) {
  const at = (p: Point): Point => (plane
    ? { x: (p.x - plane.offset.x) / plane.scale.x, y: (p.y - plane.offset.y) / plane.scale.y } : p);
  const box = (b: Bounds): Bounds => {
    const [min, max] = [at(b), at({ x: b.x + b.width, y: b.y + b.height })];
    return { ...min, width: max.x - min.x, height: max.y - min.y };
  };
  return { at, box };
}

/**
 * The one of `pages` what `q` snaps ends on, by the rules a release goes by. A move lands on the page under the pointer
 * where its box overlaps that one, else on the page the box overlaps most. Any other edit of a node stays on the node's
 * page, and what is being drawn goes on the page holding its middle. `null` off every page.
 */
export function pageSnappedOn(q: SnapCollect, pages: readonly PlacedPage[]): PlacedPage | null {
  const camera = toCamera(q);
  const pointer = q.pointer ?? q.probes[0]?.at;
  const at = pointer && camera.at(pointer);
  const subject = q.ids?.[0];
  if (subject === undefined) {
    if (at === undefined) return null;
    const from = q.origin ? camera.at(q.origin) : at;
    const middle = { x: (from.x + at.x) / 2, y: (from.y + at.y) / 2 };
    if (q.scene && pasteboardOn(q.scene)) return pageAt(pages, middle);
    return pageHolding(pages, { ...middle, width: 0, height: 0 });
  }
  const id = q.scene ? pageIdOf(q.scene, subject as NodeId) : null;
  const own = pages.find((page) => page.id === id) ?? null;
  if (q.gesture !== 'move' || q.box === undefined) return own;
  const box = camera.box(q.box);
  const under = at === undefined ? null : pageAt(pages, at);
  if (under !== null && pageOfBounds([under], box) !== null) return under;
  return pageOfBounds(pages, box) ?? own;
}

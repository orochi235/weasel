/** How the rings of a fill that does not cross itself sit inside one another. */

import { polygonContainsPoint, ringSignedArea } from '../polyline';
import type { FlattenedContours } from './crossings';
import { pointSegmentDistance } from '../points2';
import { createBoxIndex } from './nearPairs';

export interface Ring {
  start: number;
  end: number;
  area: number;
  /** The smallest ring this one lies inside, or -1. */
  parent: number;
  /** Nonzero winding number just inside this ring. */
  winding: number;
}

/** Each contour's ring. A zero-area ring has no parent and winding 0. */
export function nestRings(flat: FlattenedContours): Ring[] {
  const { coords, contourStarts } = flat;
  const total = coords.length / 2;
  const rings: Ring[] = contourStarts.map((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : total;
    return { start, end, area: ringSignedArea(coords, start, end), parent: -1, winding: 0 };
  });
  const boxes = rings.map((r) => boxOf(coords, r.start, r.end));
  const bySize = rings.map((_, i) => i).filter((i) => rings[i].area !== 0);
  bySize.sort((i, j) => Math.abs(rings[j].area) - Math.abs(rings[i].area));
  const rank = new Int32Array(rings.length).fill(-1);
  bySize.forEach((i, k) => { rank[i] = k; });
  // A ring outside another's box, grown by the tolerance `contains` allows, is not inside it.
  const grown = new Float64Array(rings.length * 4);
  boxes.forEach((b, i) => {
    const eps = toleranceOf(b);
    grown.set([b[0] - eps, b[1] - eps, b[2] + eps, b[3] + eps], i * 4);
  });
  const index = createBoxIndex(grown, rings.length);
  for (let k = 0; k < bySize.length; k++) {
    const r = rings[bySize[k]];
    const larger: number[] = [];
    index.queryBox(boxes[bySize[k]], (o) => { if (rank[o] >= 0 && rank[o] < k) larger.push(o); });
    larger.sort((a, b) => rank[b] - rank[a]);
    r.parent = larger.find((o) => contains(coords, rings[o], boxes[o], r)) ?? -1;
    r.winding = Math.sign(r.area) + (r.parent >= 0 ? rings[r.parent].winding : 0);
  }
  return rings;
}

/** How near a ring's outline a point lies to count as on it, for a ring whose box is `box`. */
function toleranceOf(box: number[]): number {
  return Math.max(box[2] - box[0], box[3] - box[1]) * 1e-9;
}

/** Whether `r` lies inside `o`, given that neither crosses the other. Judged
 *  at the first vertex of `r` not on `o`'s outline, since one on it is
 *  inside or out by rounding, then at the first such edge midpoint. A ring
 *  lying wholly on `o`'s outline traces it, and is inside. */
function contains(coords: number[], o: Ring, box: number[], r: Ring): boolean {
  const eps = toleranceOf(box);
  for (let i = r.start; i < r.end; i++) {
    const x = coords[i * 2], y = coords[i * 2 + 1];
    if (x < box[0] - eps || x > box[2] + eps || y < box[1] - eps || y > box[3] + eps) return false;
    if (!onOutline(coords, o, x, y, eps)) return polygonContainsPoint(coords, x, y, o.start, o.end);
  }
  for (let i = r.start; i < r.end; i++) {
    const j = i + 1 === r.end ? r.start : i + 1;
    const x = (coords[i * 2] + coords[j * 2]) / 2, y = (coords[i * 2 + 1] + coords[j * 2 + 1]) / 2;
    if (!onOutline(coords, o, x, y, eps)) return polygonContainsPoint(coords, x, y, o.start, o.end);
  }
  return true;
}

function onOutline(coords: number[], o: Ring, x: number, y: number, eps: number): boolean {
  for (let i = o.start; i < o.end; i++) {
    const j = i + 1 === o.end ? o.start : i + 1;
    const ax = coords[i * 2], ay = coords[i * 2 + 1];
    if (pointSegmentDistance(x, y, ax, ay, coords[j * 2], coords[j * 2 + 1]) <= eps) return true;
  }
  return false;
}

function boxOf(coords: number[], start: number, end: number): number[] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = start; i < end; i++) {
    const x = coords[i * 2], y = coords[i * 2 + 1];
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return [minX, minY, maxX, maxY];
}


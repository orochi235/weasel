/** Taking repeated points out of a fill's contours, keeping what each side of them draws. */

import type { AnchorSample, FlattenedContours } from './crossings';

/**
 * `flat` with each run of consecutive points at one position, the wrap from last to first included, as one vertex.
 * Its anchors are the run's last, which the edge leaving it starts on, and `arriving` has the first's where they
 * differ. `flat` itself when nothing repeats.
 */
export function mergeRepeats(flat: FlattenedContours): FlattenedContours {
  const { coords, contourStarts, anchorA, anchorB, anchorT } = flat;
  const total = coords.length / 2;
  const same = (i: number, j: number): boolean => coords[i * 2] === coords[j * 2] && coords[i * 2 + 1] === coords[j * 2 + 1];
  const endOf = (c: number): number => (c + 1 < contourStarts.length ? contourStarts[c + 1] : total);
  const repeats = contourStarts.some((start, c) => {
    const end = endOf(c);
    for (let i = start; i < end; i++) if (end - start > 1 && same(i, i + 1 < end ? i + 1 : start)) return true;
    return false;
  });
  if (!repeats) return flat;

  const out: FlattenedContours = { coords: [], contourStarts: [], anchorA: [], anchorB: [], anchorT: [] };
  const arriving = new Map<number, AnchorSample>();
  const push = (first: number, last: number): void => {
    if (anchorA[first] !== anchorA[last] || anchorB[first] !== anchorB[last] || anchorT[first] !== anchorT[last]) {
      arriving.set(out.coords.length / 2, { a: anchorA[first], b: anchorB[first], t: anchorT[first] });
    }
    out.coords.push(coords[last * 2], coords[last * 2 + 1]);
    out.anchorA.push(anchorA[last]);
    out.anchorB.push(anchorB[last]);
    out.anchorT.push(anchorT[last]);
  };
  contourStarts.forEach((start, c) => {
    out.contourStarts.push(out.coords.length / 2);
    // The points from `end` on repeat the contour's start, so its first run begins at the earliest of them.
    let end = endOf(c);
    while (end - 1 > start && same(end - 1, start)) end--;
    for (let i = start; i < end; i++) {
      const first = i === start && end < endOf(c) ? end : i;
      while (i + 1 < end && same(i, i + 1)) i++;
      push(first, i);
    }
  });
  if (arriving.size > 0) out.arriving = arriving;
  return out;
}

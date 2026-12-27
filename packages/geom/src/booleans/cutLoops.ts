/** Tracing the loops a cut divides a path's contours into. */

import { type Seg, type Contour, type Station, subSeg } from './contourSegments';
import type { Link } from './chordContacts';
import type { Crossing } from './cutCrossings';

/**
 * Walk the boundary arcs between the places chords meet them and the chords
 * that join those. With the fill on every contour's left, each arc ends where
 * a link starts, and goes on along that link's run and then along the arc
 * leaving its far end.
 */
export function traceLoops(
  boundaries: Contour[],
  links: ReadonlyMap<Crossing, Link>,
): { loops: Contour[]; untouched: Contour[] } {
  const leaving = new Set<Crossing>();
  const byContour = new Map<number, Set<Crossing>>();
  for (const [from, { to }] of links) {
    leaving.add(to);
    for (const c of [from, to]) {
      const list = byContour.get(c.contour) ?? new Set();
      list.add(c);
      byContour.set(c.contour, list);
    }
  }

  const arcFrom = new Map<Crossing, { segs: Seg[]; end: Crossing }>();
  const untouched: Contour[] = [];
  boundaries.forEach((contour, ci) => {
    const list = byContour.get(ci);
    if (!list) { untouched.push(contour); return; }
    const cuts = [...list].sort((x, y) => x.seg - y.seg || x.t - y.t);
    for (let k = 0; k < cuts.length; k++) {
      const from = cuts[k], to = cuts[(k + 1) % cuts.length];
      // A stretch along a chord bounds nothing on the chord's side, and the arc after it starts at its end.
      if (leaving.has(from)) arcFrom.set(from, { segs: arcBetween(contour, from, to, cuts.length === 1), end: to });
    }
  });

  const loops: Contour[] = [];
  const seen = new Set<Crossing>();
  for (const start of arcFrom.keys()) {
    if (seen.has(start)) continue;
    const loop: Contour = [];
    let at = start;
    while (!seen.has(at)) {
      seen.add(at);
      const arc = arcFrom.get(at)!;
      for (const s of arc.segs) loop.push(s);
      const { to, run } = links.get(arc.end)!;
      for (let i = 0; i + 1 < run.length; i++) loop.push([run[i], run[i + 1]]);
      at = to;
    }
    loops.push(loop);
  }
  return { loops, untouched };
}

/** The boundary from one cut point forward to the next. */
export function arcBetween(contour: Contour, from: Station, to: Station, whole: boolean): Seg[] {
  const out: Seg[] = [];
  const add = (s: Seg | null) => { if (s) out.push(s); };
  if (!whole && to.seg === from.seg && to.t > from.t) {
    add(subSeg(contour[from.seg], from.t, to.t, from.pt, to.pt));
    return out;
  }
  const n = contour.length;
  const first = contour[from.seg];
  add(subSeg(first, from.t, 1, from.pt, first[first.length - 1]));
  for (let i = (from.seg + 1) % n; i !== to.seg; i = (i + 1) % n) out.push(contour[i]);
  const last = contour[to.seg];
  add(subSeg(last, 0, to.t, last[0], to.pt));
  return out;
}

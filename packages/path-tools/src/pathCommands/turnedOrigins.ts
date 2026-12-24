/**
 * The subpaths a join turns around, and the origins that say so: tracking reads a direction off two neighbors from
 * one subpath, which a join leaves none of when it merges a two-anchor subpath's end away.
 */
import {
  forEachSegment, PATH_C, PATH_M, PATH_Q, PATH_Z, type PointOrigin, type PolygonPath, type SubpathEnd,
} from '@weasel-js/geom';

/** The subpaths `joinSubpathEnds` turns around joining `a` to `b`: `a`'s when joined by its start, `b`'s by its
 *  end, and none when both are one subpath's ends. */
export function turnedSubpathsFor(a: SubpathEnd, b: SubpathEnd): number[] {
  if (a.sub === b.sub) return [];
  return [...(a.end === 'first' ? [a.sub] : []), ...(b.end === 'last' ? [b.sub] : [])];
}

/** `origins`, an edit of `before`, with each point from a subpath in `turned` marked reversed. */
export function turnedOrigins(
  before: PolygonPath,
  origins: readonly (PointOrigin | null)[],
  turned: ReadonlySet<number>,
): (PointOrigin | null)[] {
  if (turned.size === 0) return [...origins];
  const subOf = new Int32Array(before.coords.length >> 1);
  let sub = -1;
  forEachSegment(before.commands, before.coords, (cmd, ci) => {
    if (cmd === PATH_M) sub++;
    if (cmd === PATH_Z) return;
    const n = cmd === PATH_C ? 6 : cmd === PATH_Q ? 4 : 2;
    for (let k = 0; k < n; k += 2) subOf[(ci + k) >> 1] = sub;
  }, { x: 0, y: 0 });
  return origins.map((o) => (o && turned.has(subOf[o.a]!) ? { ...o, reversed: true as const } : o));
}

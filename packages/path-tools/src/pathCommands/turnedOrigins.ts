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

/** For each point of `path`, the subpath it is in, numbered as `pathToAnchors` numbers them (a drawing command after a
 *  `Z` starts one too); which subpaths are closed; and the subpaths opened without an `M`, by the point the pen sat on. */
function subpathsOf(path: PolygonPath) {
  const subOf = new Int32Array(path.coords.length >> 1);
  const closed: boolean[] = [];
  const openedAt = new Map<number, number[]>();
  let sub = -1;
  let start = -1;
  forEachSegment(path.commands, path.coords, (cmd, ci, _x, _y, _i, opens) => {
    if (cmd === PATH_M) {
      sub++;
      start = ci >> 1;
    } else if (opens) {
      sub++;
      if (start >= 0) openedAt.set(start, [...(openedAt.get(start) ?? []), sub]);
    }
    if (cmd === PATH_Z) {
      closed[sub] = true;
      return;
    }
    const n = cmd === PATH_C ? 6 : cmd === PATH_Q ? 4 : 2;
    for (let k = 0; k < n; k += 2) subOf[(ci + k) >> 1] = sub;
  }, { x: 0, y: 0 });
  return { subOf, closed, openedAt };
}

/**
 * `origins`, an edit of `before` into `after`, with each point from a subpath in `turned` marked reversed. A subpath a
 * drawing command opens after a `Z` stores no first point: its first anchor's origin is the point the pen sat on, the
 * start of the closed subpath before it. A join leaves a closed subpath closed, so such an origin on a point of an open
 * subpath of `after` is that opened subpath's start.
 */
export function turnedOrigins(
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
  turned: ReadonlySet<number>,
): (PointOrigin | null)[] {
  if (turned.size === 0) return [...origins];
  const was = subpathsOf(before);
  const now = subpathsOf(after);
  const isTurned = (o: PointOrigin, at: number) => {
    const sub = was.subOf[o.a]!;
    if (turned.has(sub)) return true;
    const opened = was.closed[sub] === true && now.closed[now.subOf[at]!] !== true ? was.openedAt.get(o.a) : undefined;
    return opened !== undefined && opened.some((s) => turned.has(s));
  };
  return origins.map((o, at) => (o && isTurned(o, at) ? { ...o, reversed: true as const } : o));
}

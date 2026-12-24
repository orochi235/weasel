import {
  forEachSegment, nearestOnPath, PATH_C, PATH_M, PATH_Q, PATH_Z, worldCoords, type PointOrigin, type PolygonPath,
} from '@weasel-js/geom';

/** For each point of `path`, the segment it ends: the index of the point it starts from, or -1 for a point
 *  that ends none (a move or a control point). */
function segmentStarts(path: PolygonPath): Int32Array {
  const starts = new Int32Array(path.coords.length >> 1).fill(-1);
  let last = -1;
  forEachSegment(path.commands, path.coords, (cmd, ci) => {
    if (cmd === PATH_Z) return;
    const end = (ci + (cmd === PATH_C ? 6 : cmd === PATH_Q ? 4 : 2) - 2) >> 1;
    if (cmd !== PATH_M) starts[end] = last;
    last = end;
  }, { x: 0, y: 0 });
  return starts;
}

interface Span { cmd: number; coord: number; cmdEnd: number; coordEnd: number }

/** Where each subpath of `path` begins and ends: its first command and coordinate, and the ones past its last. */
function subpathSpans(path: PolygonPath): Span[] {
  const spans: Span[] = [];
  forEachSegment(path.commands, path.coords, (cmd, ci, _x, _y, k) => {
    if (cmd !== PATH_M) return;
    const last = spans.at(-1);
    if (last) { last.cmdEnd = k; last.coordEnd = ci; }
    spans.push({ cmd: k, coord: ci, cmdEnd: path.commands.length, coordEnd: path.coords.length });
  }, { x: 0, y: 0 });
  return spans;
}

type Hit = NonNullable<ReturnType<typeof nearestOnPath>>;

/** The nearest point to each of `points` on the one subpath of `whole` nearest them all, indexed into `whole`. A
 *  piece lies on one subpath, so an end it was cut at is read there, never on another subpath crossing it. */
function nearestOnOneSubpath(
  whole: PolygonPath, from: Float32Array | Float64Array, spans: readonly Span[], points: readonly { x: number; y: number }[],
): (Hit | null)[] {
  let best: (Hit | null)[] = points.map(() => null);
  let bestCost = Number.POSITIVE_INFINITY;
  for (const span of spans) {
    const cmds = whole.commands.subarray(span.cmd, span.cmdEnd), xy = from.subarray(span.coord, span.coordEnd);
    let cost = 0;
    const hits = points.map(({ x, y }) => {
      const hit = nearestOnPath(cmds, xy, x, y, { x: 0, y: 0 });
      cost += hit ? hit.distance : Number.POSITIVE_INFINITY;
      return hit && { ...hit, commandIndex: hit.commandIndex + span.cmd, coordIndex: hit.coordIndex + span.coord };
    });
    if (cost < bestCost) { bestCost = cost; best = hits; }
  }
  return best;
}

/** The anchors of `piece` by subpath, each as its point index and world position. */
function pieceRuns(piece: PolygonPath): { p: number; x: number; y: number }[][] {
  const at = worldCoords(piece);
  const runs: { p: number; x: number; y: number }[][] = [];
  forEachSegment(piece.commands, piece.coords, (cmd, ci) => {
    if (cmd === PATH_Z) return;
    const p = (ci + (cmd === PATH_C ? 6 : cmd === PATH_Q ? 4 : 2) - 2) >> 1;
    if (cmd === PATH_M || runs.length === 0) runs.push([]);
    runs.at(-1)!.push({ p, x: at[2 * p], y: at[2 * p + 1] });
  }, { x: 0, y: 0 });
  return runs;
}

/**
 * Where each anchor of `piece`, a run cut out of `whole`, lies on `whole`: on an anchor of it, or a
 * blend of the way along the segment between two, as `anchorDataPatch` reads an edit's origins. Each subpath of
 * `piece` is read on the one subpath of `whole` it lies along. Indexed by point of `piece`; a control point has none.
 */
export function pieceOrigins(whole: PolygonPath, piece: PolygonPath): (PointOrigin | null)[] {
  const from = worldCoords(whole);
  const out: (PointOrigin | null)[] = new Array(piece.coords.length >> 1).fill(null);
  // Where each subpath of `whole` begins, for the edge its Z closes.
  const subStart = new Map<number, number>();
  let begun = 0;
  forEachSegment(whole.commands, whole.coords, (cmd, ci, _x, _y, k) => {
    if (cmd === PATH_M) begun = ci >> 1;
    else if (cmd === PATH_Z) subStart.set(k, begun);
  }, { x: 0, y: 0 });
  const starts = segmentStarts(whole);
  const spans = subpathSpans(whole);
  for (const run of pieceRuns(piece)) {
    const hits = nearestOnOneSubpath(whole, from, spans, run);
    run.forEach(({ p }, i) => {
      const hit = hits[i];
      if (hit) out[p] = originAt(whole, hit, subStart, starts);
    });
  }
  return out;
}

/** The origin `hit` on `whole` stands for: an anchor, or a blend along the segment it falls on. */
function originAt(whole: PolygonPath, hit: Hit, subStart: ReadonlyMap<number, number>, starts: Int32Array): PointOrigin | null {
  const zStart = subStart.get(hit.commandIndex);
  const cmdAt = whole.commands[hit.commandIndex];
  const end = zStart ?? ((hit.coordIndex + (cmdAt === PATH_C ? 6 : cmdAt === PATH_Q ? 4 : 2) - 2) >> 1);
  const start = zStart === undefined ? starts[end] : (hit.coordIndex >> 1) - 1;
  if (start < 0) return null;
  if (hit.t <= 0) return { a: start, b: start, t: 0 };
  if (hit.t >= 1) return { a: end, b: end, t: 0 };
  return { a: start, b: end, t: hit.t };
}

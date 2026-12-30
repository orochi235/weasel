import { lengthAtCurve, pathLengthTable, type Affine, type Path } from '@weasel-js/geom';
import { cutPolyline, polylineAtCurve, trimPolyline, type Polyline } from '@weasel-js/geom/tessellate';
import { trimSpan, type ClipRibbon, type ClipSubpath } from '@weasel-js/stroke';
import { strokeRunsForTest } from '@weasel-js/stroke/test-seams';
import type { Stroke } from '@weasel-js/paint';

export interface CutBand {
  x: number;
  y: number;
  reach: number;
  drift: number;
  outlines: number[];
}

type Cap = ClipRibbon['style']['cap'];
type Point = readonly [x: number, y: number];

/** The end a ribbon `half` wide each side draws at `center`, facing along (dx, dy), from one side round to the other. */
function capPoints([x, y]: Point, [dx, dy]: Point, half: number, cap: Cap): Point[] {
  const local: Point[] = [[0, -half]];
  if (cap === 'square') local.push([half, -half], [half, half]);
  if (cap === 'round') {
    for (let i = 1; i < 18; i++) {
      const a = Math.PI * (i / 18 - 0.5);
      local.push([half * Math.cos(a), half * Math.sin(a)]);
    }
  }
  local.push([0, half]);
  const length = Math.hypot(dx, dy);
  const c = dx / length, s = dy / length;
  return local.map(([u, v]) => [x + c * u - s * v, y + s * u + c * v]);
}

const apart = ([ax, ay]: Point, [bx, by]: Point): number => Math.hypot(ax - bx, ay - by);
const segments = (points: readonly Point[]): number[] => points.slice(1).flatMap((point, i) => [...points[i], ...point]);

/** Into the space `ribbon` is built in from its polylines' own, and from there onto the screen as its mesh goes. */
function spacesOf(ribbon: ClipRibbon, [a, b, c, d, e, f]: Affine) {
  const { p, q, r } = ribbon.metric ?? { p: 1, q: 0, r: 1 };
  const ox = ribbon.mesh.origin?.x ?? 0, oy = ribbon.mesh.origin?.y ?? 0;
  return {
    into: (x: number, y: number): Point => [p * x + q * y, q * x + r * y],
    onScreen: ([u, v]: Point): Point => {
      const x = r * u - q * v + ox, y = p * v - q * u + oy;
      return [a * x + c * y + e, b * x + d * y + f];
    },
  };
}

/** Where open `points` ends, and the direction its last segment with length runs there; its start, and the first
 *  such segment, with `atStart`. */
function endOf(points: readonly number[], atStart: boolean): { center: Point; along: Point } | undefined {
  const n = points.length / 2;
  const at = (i: number): Point => [points[i * 2], points[i * 2 + 1]];
  for (let k = 1; k < n; k++) {
    const [a, b] = atStart ? [at(0), at(k)] : [at(n - 1 - k), at(n - 1)];
    if (apart(a, b) > 0) return { center: atStart ? a : b, along: [b[0] - a[0], b[1] - a[1]] };
  }
  return undefined;
}

/** Lengths closer than this are one: the dash walk and a cut reach them by different sums. */
const EPS = 1e-9;

/** `length`, along `sub`'s flattening, in the ribbon's measure. */
function inMeasure({ measure }: ClipSubpath, length: number): number {
  if (!measure) return length;
  const { world, ribbon } = measure;
  const past = world.findIndex((l) => l > length);
  if (past < 1) return past < 0 ? ribbon[ribbon.length - 1] : ribbon[0];
  const f = (length - world[past - 1]) / (world[past] - world[past - 1]);
  return ribbon[past - 1] + f * (ribbon[past] - ribbon[past - 1]);
}

/** Whether a cut at `length`, in the ribbon's measure, ends a piece `sub` strokes. One in a dash gap ends none, and
 *  neither does one a dash only starts at (or, for the trim's start, only ends at). */
function cutsPiece({ pieces }: ClipSubpath, length: number, atStart: boolean): boolean {
  return pieces.some(({ lengths }) => {
    const from = lengths![0], to = lengths![lengths!.length - 1];
    return atStart ? from <= length + EPS && length < to - EPS : from < length - EPS && length <= to + EPS;
  });
}

/** The rendered end at the trim cut, if the rebuilt stroke's dash walk reaches it. */
function drawnEndAt(runs: readonly Polyline[], cut: Point, atStart: boolean): ReturnType<typeof endOf> {
  for (const run of runs) {
    if (run.closed) continue;
    const offset = atStart ? 0 : run.points.length - 2;
    if (apart(cut, [run.points[offset], run.points[offset + 1]]) <= EPS) return endOf(run.points, atStart);
  }
  return undefined;
}

/**
 * Screen-space end bands for the uniform-width, open curved strokes in the comparison: one at each cut, between the
 * end the rebuilt run draws and the one the clipped ribbon draws. Both come from the run the trim leaves of the
 * subpath's flattening, taken into the ribbon's space and held back by its insets there: the rebuilt run ends on the
 * curve's own point, as `windowPolylines` cuts it, and the clipped one on the chord the cut lands on. A cut in a
 * dash gap has no band, since neither draws an end there.
 */
export function trimCutBands(
  path: Path, stroke: Stroke, ribbon: ClipRibbon, view: Affine, flattenTolerance?: number,
): CutBand[] {
  const span = trimSpan(path, stroke.trim);
  if (!span) return [];
  const table = pathLengthTable(path);
  const { into, onScreen } = spacesOf(ribbon, view);
  const { width, cap, startInset, endInset } = { ...ribbon.style, startInset: ribbon.startInset, endInset: ribbon.endInset };
  const rebuiltRuns = strokeRunsForTest(path, stroke, { flattenTolerance, metric: ribbon.metric, startInset, endInset });
  return [span.from, span.to].flatMap((at, end) => {
    const length = lengthAtCurve(table, at);
    if (length <= table.runStart[at.run] || length >= table.runStart[at.run + 1]) return [];
    const sub = ribbon.subpaths[at.run];
    if (!sub || sub.polyline.closed) return [];
    const { polyline } = sub;
    const place = (pos: typeof at) => (pos.run === at.run ? polylineAtCurve(polyline, pos.segment, pos.t, table.runs[at.run]) : null);
    const head = place(span.from), tail = place(span.to);
    const drawnTo = end === 0 ? inMeasure(sub, head!.length) + startInset : inMeasure(sub, tail!.length) - endInset;
    const chordInks = cutsPiece(sub, drawnTo, end === 0);
    const cut = cutPolyline(polyline, head?.length ?? 0, tail?.length ?? Infinity);
    if (!cut) return [];
    const inRibbon = (points: readonly number[]): Polyline | null => {
      const mapped: number[] = [];
      for (let i = 0; i < points.length; i += 2) mapped.push(...into(points[i], points[i + 1]));
      return trimPolyline({ ...cut, points: mapped }, startInset, endInset);
    };
    const exact = cut.points.slice();
    const k = exact.length - 2;
    if (head) [exact[0], exact[1]] = [head.x, head.y];
    if (tail) [exact[k], exact[k + 1]] = [tail.x, tail.y];
    const rebuilt = inRibbon(exact), clipped = inRibbon(cut.points);
    const onCurve = rebuilt && endOf(rebuilt.points, end === 0);
    const onChord = clipped && endOf(clipped.points, end === 0);
    if (!onCurve || !onChord) return [];
    const rebuiltEnd = drawnEndAt(rebuiltRuns, onCurve.center, end === 0);
    if (!rebuiltEnd && !chordInks) return [];

    const out = end === 0 ? -1 : 1;
    const outline = ({ center, along: [dx, dy] }: { center: Point; along: Point }) =>
      capPoints(center, [dx * out, dy * out], width / 2, cap).map(onScreen);
    const curveCap = outline(rebuiltEnd ?? onCurve), chordCap = outline(onChord);
    const [x, y] = onScreen((rebuiltEnd ?? onChord).center);
    const primary = rebuiltEnd ? curveCap : chordCap;
    return [{
      x, y,
      reach: Math.max(...primary.map((point) => apart(point, [x, y]))),
      drift: Math.max(...curveCap.map((point, i) => apart(point, chordCap[i]))),
      outlines: [...(rebuiltEnd ? segments(curveCap) : []), ...(chordInks ? segments(chordCap) : [])],
    }];
  });
}

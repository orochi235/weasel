import {
  PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, asPolygonPath, lengthAtCurve, pathLengthTable, runSegments,
  splitCubicAt, splitQuadraticAt, splitSubpaths, type CurvePosition, type LengthTable, type Path, type PolygonPath,
  lerp,
} from '@weasel-js/geom';
import type { StrokeTrim } from '@weasel-js/paint';
import { spanReach, trimSpan } from './trimSpan';

const EPS = 1e-9;

/** What a trimmed stroke draws, as a path a writer strokes itself. */
export interface TrimmedPath {
  /** One subpath per visible run, in pen order; curves split, not flattened. */
  path: Path;
  /** Per subpath, how far into its pattern a dash starts: the exact arc length from
   *  its subpath's start to the cut, the measure a writer's own dashes run in. */
  dashPhases: number[];
  /** Per subpath, whether it came from a closed one, so it takes no start or end marker. */
  fromClosed: boolean[];
}

/**
 * The part of `path` that `trim` strokes, cut on the curve points the ribbon
 * cuts at: on the corner-resolved path, at the positions `trimSpan` resolves.
 * A closed subpath the window covers whole stays closed. `null` when the
 * window draws nothing; the input path itself, with no runs listed, when there
 * is no trim.
 */
export function trimmedPath(path: Path, trim: StrokeTrim | undefined): TrimmedPath | null {
  return cutPath(path, trim);
}

/** A trim cut with each visible run's source index and its window in that subpath's length units. */
export function trimmedPathWithSources(path: Path, trim: StrokeTrim): {
  cut: TrimmedPath | null;
  sources: { run: number; start: number; end: number }[];
} {
  const sources: { run: number; start: number; end: number }[] = [];
  const cut = cutPath(path, trim, (run, start, end) => sources.push({ run, start, end }));
  return { cut, sources };
}

function cutPath(
  path: Path, trim: StrokeTrim | undefined, source?: (run: number, start: number, end: number) => void,
): TrimmedPath | null {
  if (trim === undefined) return { path, dashPhases: [], fromClosed: [] };
  const span = trimSpan(path, trim);
  if (!span) return null;
  const table = pathLengthTable(path);
  const out: TrimmedPath = { path, dashPhases: [], fromClosed: [] };
  const commands: number[] = [];
  const coords: number[] = [];
  const { runs: [r0, r1], isDot } = spanReach(table, span);
  for (let r = r0; r <= r1; r++) {
    const segs = runSegments(table, r);
    const { closed } = table.runs[r];
    if (isDot(r)) {
      // Drawn whole, as the ribbon draws it: a cap's dot where the run has a segment or a Z.
      if (writeDot(table, r, segs, commands, coords)) {
        out.dashPhases.push(0);
        out.fromClosed.push(closed);
        source?.(r, 0, 0);
      }
      continue;
    }
    const lo: CurvePosition = r === span.from.run ? span.from : { run: r, segment: 0, t: 0 };
    const hi: CurvePosition = r === span.to.run ? span.to : { run: r, segment: segs - 1, t: 1 };
    const at = table.runStart[r];
    const head = lengthAtCurve(table, lo) - at;
    const end = lengthAtCurve(table, hi) - at;
    if (segs <= 0 || end - head <= EPS) continue;
    const whole = closed && head <= EPS && table.runStart[r + 1] - lengthAtCurve(table, hi) <= EPS;
    writeRun(table, r, lo, hi, whole, commands, coords);
    out.dashPhases.push(whole ? 0 : head);
    out.fromClosed.push(closed);
    source?.(r, head, end);
  }
  if (out.dashPhases.length === 0) return null;
  const shape = path.kind === 'rect' ? asPolygonPath(path) : path;
  out.path = {
    kind: 'polygon',
    commands: Uint8Array.from(commands),
    coords: Float32Array.from(coords),
    fillRule: shape.fillRule,
    ...(shape.origin ? { origin: shape.origin } : {}),
  };
  return out;
}

/** One stroke a writer states a {@link TrimmedPath} in. */
export interface TrimmedRun {
  path: Path;
  dashPhase: number;
  fromClosed: boolean;
}

/** What splits a {@link TrimmedPath} into separate {@link TrimmedRun}s. Both default to false. */
export interface TrimmedRunsOptions {
  /** Split where subpaths differ in dash phase: for a writer that restarts a dash on every subpath. */
  dashed?: boolean;
  /** Split where subpaths differ in whether they came from a closed subpath: for a writer that sets markers per element. */
  byClosed?: boolean;
}

/** `cut` as the strokes a writer states separately: the whole path as one, unless `opts` asks it split. */
export function trimmedRuns(cut: TrimmedPath, opts: TrimmedRunsOptions = {}): TrimmedRun[] {
  const { dashed = false, byClosed = false } = opts;
  const { dashPhases: phases, fromClosed } = cut;
  const alike = (i: number) => (!byClosed || fromClosed[i] === fromClosed[0]) && (!dashed || phases[i] === phases[0]);
  if (phases.every((_p, i) => alike(i))) {
    return [{ path: cut.path, dashPhase: phases[0] ?? 0, fromClosed: fromClosed[0] ?? false }];
  }
  return splitSubpaths(cut.path as PolygonPath).map((path, i) => ({ path, dashPhase: phases[i], fromClosed: fromClosed[i] }));
}

/** Run `r` of `table` from `lo` to `hi`, opened with an `M`; `whole` closes it with a `Z` instead
 *  of writing a straight closing edge. */
function writeRun(
  table: LengthTable, r: number, lo: CurvePosition, hi: CurvePosition, whole: boolean,
  commands: number[], coords: number[],
): void {
  const { points, controls } = table.runs[r];
  const n = points.length / 2;
  for (let k = lo.segment; k <= hi.segment; k++) {
    const ctl = controls?.[k];
    const cmd = !ctl || ctl.length === 0 ? PATH_L : ctl.length === 2 ? PATH_Q : PATH_C;
    const j = (k + 1) % n;
    const seg = [points[k * 2], points[k * 2 + 1], ...(ctl ? Array.from(ctl) : []), points[j * 2], points[j * 2 + 1]];
    const piece = subSegment(cmd, seg, k === lo.segment ? lo.t : 0, k === hi.segment ? hi.t : 1);
    if (k === lo.segment) {
      commands.push(PATH_M);
      coords.push(piece[0], piece[1]);
    }
    if (whole && cmd === PATH_L && k === n - 1) break;
    commands.push(cmd);
    for (let i = 2; i < piece.length; i++) coords.push(piece[i]);
  }
  if (whole) commands.push(PATH_Z);
}

/** Run `r` of `table`, of no length, as it stands: false, writing nothing, when it has neither a
 *  segment nor a Z, and so draws nothing. */
function writeDot(table: LengthTable, r: number, segs: number, commands: number[], coords: number[]): boolean {
  const { points, closed } = table.runs[r];
  if (segs > 0) {
    writeRun(table, r, { run: r, segment: 0, t: 0 }, { run: r, segment: segs - 1, t: 1 }, closed, commands, coords);
  } else if (closed && points.length >= 2) {
    commands.push(PATH_M, PATH_Z);
    coords.push(points[0], points[1]);
  } else {
    return false;
  }
  return true;
}

/** Segment `c`, drawn by `cmd`, between parameters `t0` and `t1`, as its pen then its coords. */
function subSegment(cmd: number, c: number[], t0: number, t1: number): number[] {
  if (cmd === PATH_L) {
    const at = (t: number) => [lerp(c[0], c[2], t), lerp(c[1], c[3], t)];
    return [...at(t0), ...at(t1)];
  }
  const split = (p: number[], t: number): [number[], number[]] => (cmd === PATH_Q
    ? splitQuadraticAt(p[0], p[1], p[2], p[3], p[4], p[5], t)
    : splitCubicAt(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], t));
  const head = t1 >= 1 ? c : split(c, t1)[0];
  return t0 <= 0 ? head : split(head, t1 > 0 ? t0 / t1 : 0)[1];
}

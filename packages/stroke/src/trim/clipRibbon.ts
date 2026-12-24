/**
 * A trimmed stroke's ribbon built once for every trim, for a shader to clip.
 *
 * Every vertex carries an arc length along its own subpath, and a trim becomes
 * the window of lengths a fragment of each subpath must fall in
 * (`clipWindow`), so animating it changes a uniform rather than the mesh. Lengths start
 * again at each subpath because they are float32: counted from the path's
 * start, a short subpath far along it has no two that differ. The ends a cut
 * leaves are built per window, small.
 *
 * Each segment keeps its whole quad at a turn rather than meeting its
 * neighbor inside it (`innerJoins`): a meeting hands part of one segment's
 * ground to the other, which a cut through that other would then clip away.
 * Inside a turn the ribbon so covers twice what `tessellateStroke`'s covers
 * once, which only an opaque stroke cannot show.
 *
 * A closed subpath draws differently whole and cut, joined at its seam or
 * capped there, so it is built twice: closed, shown only while the window
 * covers all of it, and opened at its seam, shown only while it does not.
 */
import type { Path } from '@weasel-js/geom';
import { type Mesh, type Polyline, trimPolylineFrom } from '@weasel-js/geom/tessellate';
import type { Stroke } from '@weasel-js/paint';
import { dashPolylines, type MeasuredPolyline, polylinesLength } from '../tessellate/dash';
import { expandPolyline, joinBevels, type RibbonOut, type RibbonStyle } from '../tessellate/expandPolyline';
import { untrimmedWorldLength } from '../tessellate/ribbonWindow';
import { widthHasInk, ribbonMesh, ribbonStyle, strokePolylines } from '../tessellate/stroke';
import { coordsOutOfMetric, polylineIntoMetric, polylineOutOfMetric, type StrokeMetric } from '../tessellate/metric';
import { opened } from './windowPolylines';

/** A vertex of an open subpath: drawn where its length is in the window. */
export const CLIP_OPEN = 0;
/** A vertex of a closed subpath built closed: drawn only while the window covers the subpath. */
export const CLIP_WHOLE = 1;
/** A vertex of a closed subpath opened at its seam: drawn where its length is in the window, unless that covers the subpath. */
export const CLIP_CUT = 2;

/** One subpath. Its lengths count from its own start, in the ribbon's measure. */
export interface ClipSubpath {
  /** Its flattening in world, which a trim's curve positions are placed on. */
  polyline: Polyline;
  /** Its own length in the ribbon's measure, a closed one's closing edge included. */
  length: number;
  /** For a ribbon built in a metric: each point's length along `polyline`, the
   *  closing point's last on a closed one, and the same in the metric. */
  measure?: { world: Float64Array; ribbon: Float64Array };
  /** What the ribbon strokes of it as open runs, in length order, each point's
   *  length carried: what a cut end is built from. */
  pieces: MeasuredPolyline[];
  /** Its triangles in the ribbon's mesh: the first index and how many. */
  firstIndex: number;
  indexCount: number;
}

/** A ribbon every trim of a stroke can be clipped from. */
export interface ClipRibbon {
  mesh: Mesh;
  /** Three floats a vertex: its arc length along its subpath; the length of the
   *  closed subpath it belongs to (0 for an open one); and its `CLIP_*` kind. */
  trim: Float32Array;
  subpaths: ClipSubpath[];
  style: RibbonStyle;
  /** The insets each open subpath's run ends take, at a cut as at its own end. */
  startInset: number;
  endInset: number;
  /** The metric the ribbon was built in, whose space each subpath's `pieces`, `style`, the
   *  insets and every length are in; the mesh is mapped back out to world. */
  metric?: StrokeMetric;
  /** What the ribbon was dashed with, for a piece a cut end builds anew: the stroke's pattern and
   *  `dashOffset`, and the length the solid-dash decision read. Absent for an undashed stroke. */
  dash?: { pattern: readonly number[]; offset: number | undefined; length: number };
}

/** How {@link clipRibbon} builds a ribbon. */
export interface ClipRibbonOptions {
  /** Bezier flattening tolerance, read as `StrokeOptions.flattenTolerance` is. */
  flattenTolerance?: number;
  /** How far each open run's start is held back, as `ClipRibbon.startInset` reports it. Default 0. */
  startInset?: number;
  /** How far each open run's end is held back. Default 0. */
  endInset?: number;
  /** The space to build the ribbon in; world when left out. */
  metric?: StrokeMetric;
}

/**
 * `stroke`'s ribbon along `path`, untrimmed but for its insets, with the
 * lengths a trim clips it by. Under `metric` it is built in that metric's
 * space, as `tessellateStroke` builds it, and the insets and lengths are that
 * space's; otherwise they are world lengths. `stroke.trim` is not read: any
 * trim clips the same ribbon.
 */
export function clipRibbon(
  path: Path, stroke: Stroke,
  opts: ClipRibbonOptions = {},
): ClipRibbon {
  const style: RibbonStyle = { ...ribbonStyle(stroke), meet: false };
  const si = Math.max(0, opts.startInset ?? 0);
  const ei = Math.max(0, opts.endInset ?? 0);
  const strokeIn = widthHasInk(style.width)
    ? strokePolylines(path, stroke, style.width, opts.flattenTolerance, opts.metric) : null;
  const polylines = !strokeIn ? [] : strokeIn.polylines
    .map((pl) => (opts.metric && !strokeIn.rectInMetric ? into(pl, opts.metric) : pl));
  const ribbon: ClipRibbon = {
    mesh: ribbonMesh({ verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] }, path),
    trim: new Float32Array(0), subpaths: [], style, startInset: si, endInset: ei,
    ...(opts.metric ? { metric: opts.metric } : {}),
  };
  if (!strokeIn) return ribbon;
  const metric = opts.metric;
  const dashLength = stroke.dash === undefined ? undefined : untrimmedWorldLength(polylines, si, ei);
  if (stroke.dash !== undefined) ribbon.dash = { pattern: stroke.dash, offset: stroke.dashOffset, length: dashLength! };
  const dash = (pls: MeasuredPolyline[]) => dashPolylines(pls, stroke.dash, undefined, dashLength, stroke.dashOffset);
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [], lengths: [] };
  const trim: number[] = [];
  const tag = (from: number, length: number, kind: number) => {
    for (let v = from; v < out.verts.length / 2; v++) trim.push(out.lengths![v] ?? 0, length, kind);
  };

  for (const line of polylines) {
    // Which joins bevel for their taper is read on the whole line, which every piece cut from it keeps.
    const bevels = joinBevels(line, style);
    const pl = bevels ? { ...line, bevels } : line;
    const length = polylinesLength([pl]);
    const pieces: MeasuredPolyline[] = [];
    const firstIndex = out.idx.length;
    let polyline = pl, measure: ClipSubpath['measure'];
    if (metric) {
      const world = { ...pl, points: pl.points.slice() };
      polylineOutOfMetric(world, metric);
      polyline = world;
      measure = { world: cumulative(world), ribbon: cumulative(pl) };
    }
    if (pl.closed) {
      let from = out.verts.length / 2;
      for (const piece of dash([pl])) expandPolyline(piece, style, out);
      tag(from, length, CLIP_WHOLE);
      from = out.verts.length / 2;
      expandPieces(dash([measured(opened(pl), 0)]), style, out, pieces);
      tag(from, length, CLIP_CUT);
    } else {
      const run = trimPolylineFrom(pl, si, ei);
      const from = out.verts.length / 2;
      if (run) expandPieces(dash([measured(run.polyline, run.start)]), style, out, pieces);
      tag(from, 0, CLIP_OPEN);
    }
    ribbon.subpaths.push({
      polyline, length, ...(measure ? { measure } : {}), pieces, firstIndex, indexCount: out.idx.length - firstIndex,
    });
  }
  ribbon.mesh = ribbonMesh(out, path);
  if (metric) coordsOutOfMetric(ribbon.mesh.vertices, metric);
  ribbon.trim = new Float32Array(trim);
  return ribbon;
}

function into(pl: Polyline, metric: StrokeMetric): Polyline {
  const copy = { ...pl, points: pl.points.slice() };
  polylineIntoMetric(copy, metric);
  return copy;
}

/** Each point's length along `pl` from its first, then a closed one's closing point. */
function cumulative(pl: Polyline): Float64Array {
  const p = pl.points;
  const n = p.length / 2;
  const out = new Float64Array(pl.closed ? n + 1 : n);
  for (let i = 1; i < out.length; i++) {
    const j = i % n;
    out[i] = out[i - 1] + Math.hypot(p[j * 2] - p[i * 2 - 2], p[j * 2 + 1] - p[i * 2 - 1]);
  }
  return out;
}

function expandPieces(pieces: MeasuredPolyline[], style: RibbonStyle, out: RibbonOut, into: MeasuredPolyline[]): void {
  for (const piece of pieces) {
    expandPolyline(piece, style, out, piece.lengths);
    into.push(piece);
  }
}

/** `pl` with each point's length along it, starting from `start`. */
function measured(pl: Polyline, start: number): MeasuredPolyline {
  const p = pl.points;
  const lengths = new Float64Array(p.length / 2);
  lengths[0] = start;
  for (let i = 1; i < lengths.length; i++) {
    lengths[i] = lengths[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  }
  return { ...pl, lengths };
}

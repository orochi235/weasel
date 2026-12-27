/**
 * A stroke's marker heads as placed geometry, and how far they reach.
 */

import { scaleVertexWidth, type MarkerPaint, type MarkerRef, type Stroke } from '@weasel-js/paint';
import {
  type Path, type PolygonPath, asPolygonPath, resolveCornersWithSources, transformPath, worldCoords,
} from '@weasel-js/geom';
import { extractPolylines, type ExtractOptions, type Polyline } from '@weasel-js/geom/tessellate';
import { createWarnOnce } from '@weasel-js/registry';
import { markerOf, type MarkerEntry } from './strokeMarkers';
import { markerKeyOf, resolveMarkerSize, strokeInsets } from './markerInset';
import { markerSitesOnCut, type MarkerSite } from './markerSites';
import { headInset, trimInSpace } from './tessellate/insets';
import { strokeFlattening } from './tessellate/flattening';
import { ribbonAligns, widthHasInk } from './tessellate/stroke';
import { windowTrim } from './trim/windowPolylines';
import {
  polylineIntoMetric, type ScreenSpace, type StrokeSpaces, type StrokeMetric,
} from './tessellate/metric';

/** A marker's shape carried through its placement, its corners as the curves the placement makes of them,
 *  measured from `origin`, the stroked path's, as the placement is. */
function placed(shape: PolygonPath, at: MarkerPlacement, origin: PolygonPath['origin']): PolygonPath {
  const head = transformPath(asPolygonPath(shape), markerPlacementMap(at), { expandCorners: true, autoOrigin: false }) as PolygonPath;
  if (!origin) return head;
  const own = head.origin;
  return { ...head, origin: own ? { x: origin.x + own.x, y: origin.y + own.y } : origin };
}

/** One head's placed geometry, before any paint is applied. */
export interface MarkerHead {
  readonly entry: MarkerEntry;
  readonly path: PolygonPath;
  readonly size: number;
  /** Where it was built, when not in world — `size` is in this space's units. */
  readonly space?: ScreenSpace;
}

/**
 * Where one head goes: its shape (`markerShape`) turned by `angle` and moved
 * to `x`, `y` in `space`, then mapped out of that space's metric into the
 * stroked path's coordinates, which are measured from its origin.
 */
export interface MarkerPlacement {
  readonly role: 'start' | 'mid' | 'end';
  readonly entry: MarkerEntry;
  readonly size: number;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly space?: ScreenSpace;
}

/** A head's geometry at its anchor, pointing along +x, before placement, its
 *  curves flattened to `tolerance`: whatever `Path` the entry returns, as a
 *  command stream whose coords are its points themselves, with no origin. */
export function markerShape(entry: MarkerEntry, size: number, stroke: Stroke, tolerance?: number): PolygonPath {
  const ctx = tolerance === undefined ? { size, stroke } : { size, stroke, tolerance };
  const own = asPolygonPath(entry.path(ctx));
  if (own.origin === undefined) return own;
  // The placement measures the shape from the anchor, so an origin is added in, not dropped.
  const { origin: _own, ...shape } = own;
  return { ...shape, coords: Float32Array.from(worldCoords(own)) };
}

/**
 * `placement` as the affine map `[a, b, c, d, tx, ty]` (x' = a·x + c·y + tx)
 * taking its shape into the stroked path's coordinates — what `markerHeads`
 * applies to the shape.
 */
export function markerPlacementMap(placement: MarkerPlacement): [number, number, number, number, number, number] {
  const cos = Math.cos(placement.angle), sin = Math.sin(placement.angle);
  const m = placement.space?.metric;
  if (m === undefined) return [cos, sin, -sin, cos, placement.x, placement.y];
  // P⁻¹ = [[r, −q], [−q, p]] after the rotation and the move.
  const out = (x: number, y: number) => [m.r * x - m.q * y, m.p * y - m.q * x];
  const [a, b] = out(cos, sin);
  const [c, d] = out(-sin, cos);
  const [tx, ty] = out(placement.x, placement.y);
  return [a, b, c, d, tx, ty];
}

/**
 * Every marker head for `path` under `stroke`, placed but unpainted.
 * `strokeWidth` is the already width-resolved stroke width; `flattenTolerance`
 * matches what the ribbon used, so heads land on the same flattened vertices
 * the stroke did. A head `spaces` puts in a screen space is placed and sized
 * there and comes back in world units, so it meets the line it caps. Under
 * `stroke.trim` heads sit on the visible runs, windowed as the ribbon is.
 */
export function markerHeads(
  path: Path,
  stroke: Stroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
  metric = spaces.ribbon?.metric,
): MarkerHead[] {
  return headsOn(path, stroke, strokeWidth, flattenTolerance, spaces, metric, authoredSources(path));
}

/**
 * {@link markerHeads} on a path already cut from an authored one, whose anchors `sources` numbers by the authored
 * anchors, so a mid head still goes on each authored vertex once. Null or absent `sources` reads `path` as authored.
 */
export function markerHeadsNumbered(
  path: Path,
  stroke: Stroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces,
  sources?: Uint32Array | null,
): MarkerHead[] {
  return headsOn(path, stroke, strokeWidth, flattenTolerance, spaces, spaces.ribbon?.metric, sources ?? authoredSources(path));
}

/** The authored anchor each anchor of `path` with its corners cut comes from; null where the cuts add none. */
const authoredSources = (path: Path): Uint32Array | null =>
  path.kind === 'polygon' ? resolveCornersWithSources(path).anchorSources : null;

function headsOn(
  path: Path,
  stroke: Stroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces,
  metric: StrokeMetric | undefined,
  sources: Uint32Array | null,
): MarkerHead[] {
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const resolved = withResolvedWidth(stroke, strokeWidth);
  const polylines = markerPolylines(path, stroke, strokeWidth, flattenTolerance, metric);
  return placementsOn(path, stroke, strokeWidth, spaces, polylines, sources).map((at) => {
    const head = placed(markerShape(at.entry, at.size, resolved, flattenTolerance), at, origin);
    const { entry, size, space } = at;
    return space ? { entry, size, path: head, space } : { entry, size, path: head };
  });
}

/** `stroke` with its width `width`, as `MarkerCtx` promises a head's geometry: the same object when it already is,
 *  so a cache keyed on the stroke still finds it. */
export function withResolvedWidth<S extends Pick<Stroke, 'width'>>(stroke: S, width: number): S {
  return stroke.width === width ? stroke : { ...stroke, width };
}

/**
 * Where every marker head for `path` under `stroke` goes, as `markerHeads`
 * places them, without building any. `polylines` is the path's flattening
 * (`markerPolylines`), passed by a caller that keeps it across trims.
 */
export function markerPlacements(
  path: Path,
  stroke: Stroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
  polylines: readonly Polyline[] = markerPolylines(path, stroke, strokeWidth, flattenTolerance, spaces.ribbon?.metric),
): MarkerPlacement[] {
  return placementsOn(path, stroke, strokeWidth, spaces, polylines, authoredSources(path));
}

/** {@link markerPlacements} on `polylines`, whose anchors `sources` maps to the authored ones a mid head goes on. */
function placementsOn(
  path: Path,
  stroke: Stroke,
  strokeWidth: number,
  spaces: StrokeSpaces,
  polylines: readonly Polyline[],
  sources: Uint32Array | null,
): MarkerPlacement[] {
  const refs = { start: stroke.markerStart, mid: stroke.markerMid, end: stroke.markerEnd };
  if (refs.start === undefined && refs.mid === undefined && refs.end === undefined) return [];

  // Heads sharing a space share one pass over the polyline mapped into it.
  const groups = new Map<ScreenSpace | undefined, { start: boolean; mid: boolean; end: boolean }>();
  for (const role of ['start', 'mid', 'end'] as const) {
    if (refs[role] === undefined) continue;
    const space = spaces[role];
    let want = groups.get(space);
    if (want === undefined) groups.set(space, (want = { start: false, mid: false, end: false }));
    want[role] = true;
  }

  const insets = strokeInsets(stroke, strokeWidth);
  const cuts = insets.start > 0 || insets.end > 0;
  const ribbon = spaces.ribbon?.metric ?? null;
  // The polylines number the path with its corners cut; a mid head goes on each authored vertex once.
  const out: MarkerPlacement[] = [];
  for (const { polyline: pl, fromClosed } of headRuns(path, stroke, polylines)) {
    // Both ends are cut together, each inset in its head's own space, as the ribbon cuts them (`strokeToPath`).
    const shared = !cuts || fromClosed ? pl : trimInSpace(
      ownPoints(pl), null, ribbon,
      headInset(insets.start, spaces.start, spaces.ribbon), headInset(insets.end, spaces.end, spaces.ribbon),
    );
    // Paint order is start, mids in path order, end, whichever heads share a space.
    const byRole: Record<MarkerPlacement['role'], MarkerPlacement[]> = { start: [], mid: [], end: [] };
    for (const [space, want] of groups) {
      const inSpace = space ? ownPoints(pl) : pl;
      if (space) polylineIntoMetric(inSpace, space.metric);
      const cut = shared === pl ? inSpace : shared && trimInSpace(ownPoints(shared), ribbon, space?.metric ?? null, 0, 0);
      for (const site of markerSitesOnCut(inSpace, want, fromClosed, insets, cut, sources)) {
        const ref: MarkerRef | undefined = refs[site.role];
        if (ref === undefined) continue;
        const entry = markerOf(ref);
        if (entry === undefined) {
          warnUnknownMarker(markerKeyOf(ref));
          continue;
        }
        const size = resolveMarkerSize(ref, strokeWidth);
        const { x, y, angle } = turned(site, entry.orient);
        const at = { role: site.role, entry, size, x, y, angle };
        byRole[site.role].push(space ? { ...at, space } : at);
      }
    }
    out.push(...byRole.start, ...byRole.mid, ...byRole.end);
  }
  return out;
}

/** Where a head at `site` goes and the way it points under `orient`. A fixed angle turns a seated head about its
 *  back, which stays on the line's cut, so its anchor moves off the shaft's axis onto its own. */
function turned(site: MarkerSite, orient: MarkerEntry['orient']): { x: number; y: number; angle: number } {
  if (orient === undefined || orient === 'auto') return site;
  if (site.cut === undefined) return { x: site.x, y: site.y, angle: orient };
  const inset = Math.hypot(site.x - site.cut.x, site.y - site.cut.y);
  return { x: site.cut.x + inset * Math.cos(orient), y: site.cut.y + inset * Math.sin(orient), angle: orient };
}

/** `pl` with points of its own, for a step that maps them in place. */
const ownPoints = (pl: Polyline): Polyline => ({ ...pl, points: pl.points.slice() });

const warnOnce = createWarnOnce();

function warnUnknownMarker(key: string): void {
  warnOnce(`weasel: no marker "${key}" is registered, so the stroke draws no head there; `
    + 'check the spelling, or register it with registerMarker().');
}

/** How {@link markerPolylines} flattens `path`: everything about the stroke the polylines depend on, so a cache of
 *  them keys on this. An aligned stroke cut from a ribbon twice as wide flattens at that width, as the ribbon does. */
export function markerFlattening(
  path: Path, stroke: Stroke, strokeWidth: number, flattenTolerance: number | undefined,
  metric?: StrokeMetric,
): ExtractOptions {
  const k = ribbonAligns(path, stroke, metric) ? 1 : 2;
  const widths = stroke.vertexWidths && k !== 1 ? stroke.vertexWidths.map((w) => scaleVertexWidth(w, k)) : stroke.vertexWidths;
  return strokeFlattening(flattenTolerance, k * strokeWidth, widths, metric);
}

/** The flattening of `path` heads sit on: the corner-resolved path, as the ribbon flattens it. */
export function markerPolylines(
  path: Path, stroke: Stroke, strokeWidth: number, flattenTolerance: number | undefined,
  metric?: StrokeMetric,
): Polyline[] {
  return extractPolylines(path, markerFlattening(path, stroke, strokeWidth, flattenTolerance, metric));
}

/** The runs heads sit on: `polylines`, windowed as the ribbon is under a trim,
 *  so a head meets the line's end. */
function headRuns(
  path: Path, stroke: Stroke, polylines: readonly Polyline[],
): { polyline: Polyline; fromClosed: boolean }[] {
  if (stroke.trim === undefined) return polylines.map((polyline) => ({ polyline, fromClosed: polyline.closed }));
  return windowTrim(polylines, path, stroke.trim)?.windowed ?? [];
}

/**
 * A key for the stroke fields `entry`'s geometry reads, or `null` when the
 * entry does not say which it reads and only the stroke's identity can stand
 * in for them.
 */
export function markerReadsKey(entry: MarkerEntry, stroke: Stroke): string | null {
  if (entry.reads === undefined) return null;
  let key = '';
  try {
    for (const field of entry.reads) key += `${JSON.stringify(stroke[field]) ?? ''}|`;
  } catch {
    // A paint can carry an application's own data, which JSON may refuse: a cycle, a BigInt.
    return null;
  }
  return key;
}

/** The parts of a head {@link paintedMarkerParts} says paint. */
export interface PaintedMarkerParts {
  readonly fill: boolean;
  readonly outline: boolean;
}

/**
 * Which of `entry`'s fill and outline put ink down under `stroke`, as the renderer paints them: a `'none'` paint
 * never does, a `'line'` one, the default, only while the stroke has a paint, and a head's own always. An outline
 * whose width paints nothing (zero, negative, or not finite) puts no ink down in any paint.
 */
export function paintedMarkerParts(entry: MarkerEntry, stroke: Stroke): PaintedMarkerParts {
  const paints = (paint: MarkerPaint = 'line') => (paint === 'line' ? stroke.paint != null : paint !== 'none');
  const ring = entry.outline || undefined;
  return { fill: paints(entry.fill), outline: !!ring && widthHasInk(ring.width) && paints(ring.paint) };
}

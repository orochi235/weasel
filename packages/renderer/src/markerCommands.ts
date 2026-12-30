/**
 * Turning a stroke's markers into draw commands.
 *
 * Separate `PathDrawCommand`s rather than triangles appended to the stroke
 * ribbon: an entry may carry a fill and an outline at once, or a paint that
 * differs from the line's, neither of which one mesh can express — and folding
 * them in would drag the whole marker vocabulary into the ribbon cache key.
 */

import type { CommandPaint, CommandStroke } from '@weasel-js/paint';
import { type Affine, mat3, type Path, type PolygonPath, boundsOfPath, transformPath } from '@weasel-js/geom';
import {
  headDrawnApart, markerPlacementMap, markerPlacements, markerShape, type MarkerEntry, type MarkerPaint,
  type MarkerPlacement, type StrokeSpaces, widthHasInk, withResolvedWidth,
} from '@weasel-js/stroke';
import type { GroupDrawCommand, PathDrawCommand } from './DrawCommand';
import { commandPaint } from './patterns/commandPaint';
import { isPaintKindPending } from './paintToLocalUnits';
import type { ResolvedCommandStroke } from './strokeLengths';

/** A marker's own paint is resolved against its head's box, as a node's is
 *  against the node's. `null` for a paint that failed to resolve, a tile that
 *  cannot rasterize yet, apart from `undefined` for one that paints nothing.
 *  A paint of a kind that has not landed comes back unconverted; see {@link ownPaintPending}. */
function resolvePaint(
  p: MarkerPaint | undefined, stroke: CommandStroke, fallback: MarkerPaint, head: PolygonPath,
): CommandPaint | undefined | null {
  const v = p ?? fallback;
  if (v === 'none') return undefined;
  if (v === 'line') return stroke.paint;
  return commandPaint(v, boundsOfPath(head));
}

/** One draw of a head's unplaced shape: its fill, its outline, or both where
 *  they paint in the same frame. */
export interface ShapeDraw {
  readonly cmd: PathDrawCommand;
  /** Painted in the line's frame, as a `'line'` paint is, rather than the head's own. */
  readonly inLineFrame: boolean;
}

/**
 * `shape`, a head at its anchor before placement, as the draws its fill and
 * outline make in `stroke`'s paint; empty where both resolve to no paint. A
 * `'line'` paint is the line's and is measured in the line's frame; a head's
 * own paint is resolved against `shape`'s box and moves with the head. The
 * outline is a width in the head's units, which a placement out of a screen
 * space maps onto the screen with the head.
 */
export function shapeDraws(entry: MarkerEntry, shape: PolygonPath, size: number, stroke: CommandStroke): ShapeDraw[] {
  return shapeDrawsFor(entry, shape, size, stroke).draws;
}

/** {@link shapeDraws}, and whether every paint resolved: `false` when a paint was left out only because it could
 *  not resolve yet, or drawn unconverted because its kind has not landed, so a cache of the draws knows to ask
 *  again. */
export function shapeDrawsFor(
  entry: MarkerEntry, shape: PolygonPath, size: number, stroke: CommandStroke,
): { draws: ShapeDraw[]; resolved: boolean } {
  const fillPaint = resolvePaint(entry.fill, stroke, 'line', shape);
  const ring = entry.outline || undefined;
  const outlineWidth = ring ? ring.width * size : 0;
  const outlined = ring && widthHasInk(outlineWidth) ? ring : undefined;
  const outlinePaint = outlined ? resolvePaint(outlined.paint, stroke, 'line', shape) : undefined;
  return {
    draws: drawsFor(entry, shape, outlineWidth, fillPaint ?? undefined, outlinePaint ?? undefined),
    resolved: fillPaint !== null && outlinePaint !== null && !ownPaintPending(entry.fill) && !ownPaintPending(outlined?.paint),
  };
}

/** Whether `p` is a head's own paint of a kind that has not landed yet. */
const ownPaintPending = (p: MarkerPaint | undefined): boolean =>
  p !== undefined && p !== 'line' && p !== 'none' && isPaintKindPending(p);

function drawsFor(
  entry: MarkerEntry, shape: PolygonPath, outlineWidth: number, fill: CommandPaint | undefined, outline: CommandPaint | undefined,
): ShapeDraw[] {
  const fillLine = (entry.fill ?? 'line') === 'line';
  const outlineLine = (!entry.outline || (entry.outline.paint ?? 'line') === 'line');
  const stroked = outline
    ? { paint: outline, width: outlineWidth, cap: 'round' as const, join: 'round' as const }
    : undefined;
  if (fill && stroked && fillLine !== outlineLine) {
    return [
      { cmd: { kind: 'path', path: shape, fill: { paint: fill } }, inLineFrame: fillLine },
      { cmd: { kind: 'path', path: shape, stroke: stroked }, inLineFrame: outlineLine },
    ];
  }
  if (!fill && !stroked) return [];
  return [{
    cmd: { kind: 'path', path: shape, ...(fill ? { fill: { paint: fill } } : {}), ...(stroked ? { stroke: stroked } : {}) },
    inLineFrame: fill ? fillLine : outlineLine,
  }];
}

/** Every marker command for `path` under `stroke`, the stroke `resolveStrokeLengths` returns with `spaces`, so a
 *  `{ px }` size is already a number; a head `spaces` puts in a screen space is built there. */
export function markerDrawCommands(
  path: Path,
  stroke: ResolvedCommandStroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
): (PathDrawCommand | GroupDrawCommand)[] {
  return placedMarkerCommands(path, stroke, strokeWidth, flattenTolerance, spaces);
}

/**
 * Every marker head for `path` under `stroke` as the renderer draws it. A draw in a head's own paint is
 * the head's shape at its anchor in a group that places it, so that paint, resolved against the unplaced
 * shape, turns with the head; a draw in the line's paint is the placed shape, its paint left in the
 * line's frame. `stroke` is the one `resolveStrokeLengths` returns beside `spaces`, so a `{ px }` marker
 * size has been resolved against the transform; `strokeWidth` is its width, one with nothing to draw has no heads
 * either. `paints: 'own'` gives only the heads drawn apart (`headDrawnApart`), those with a fill or an outline in a
 * paint of their own, each whole and in the renderer's order, its draws in the line's paint included: the heads
 * `strokeToPath` leaves out of a stroke passed through `withoutHeadsApart`.
 */
export function placedMarkerCommands(
  path: Path,
  stroke: ResolvedCommandStroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
  paints: 'all' | 'own' = 'all',
): (PathDrawCommand | GroupDrawCommand)[] {
  if (!widthHasInk(strokeWidth)) return [];
  const sized = withResolvedWidth(stroke, strokeWidth);
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const out: (PathDrawCommand | GroupDrawCommand)[] = [];
  for (const at of markerPlacements(path, sized, strokeWidth, flattenTolerance, spaces)) {
    if (paints === 'own' && !headDrawnApart(at.entry)) continue;
    const shape = markerShape(at.entry, at.size, sized, flattenTolerance);
    const [a, b, c, d, tx, ty] = markerPlacementMap(at);
    const map: Affine = [a, b, c, d, tx + (origin?.x ?? 0), ty + (origin?.y ?? 0)];
    for (const { cmd, inLineFrame } of shapeDraws(at.entry, shape, at.size, sized)) {
      out.push(inLineFrame ? placedDraw(cmd, map, at.space) : { kind: 'group', transform: mat3.fromAffine(map), children: [cmd] });
    }
  }
  return out;
}

/** A draw in the line's paint with its shape placed by `map`. An outline placed out of a screen space
 *  goes out as the screen width it stands for. */
function placedDraw(cmd: PathDrawCommand, map: Affine, space: MarkerPlacement['space']): PathDrawCommand {
  const placed = { ...cmd, path: transformPath(cmd.path, map, { expandCorners: true }) };
  if (!cmd.stroke || !space) return placed;
  return { ...placed, stroke: { ...cmd.stroke, width: { px: (cmd.stroke.width as number) * space.pxPerUnit } } };
}

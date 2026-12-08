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
  markerHeads, markerPlacementMap, markerPlacements, markerShape, type MarkerEntry, type MarkerHead, type MarkerPaint,
  type MarkerPlacement, type StrokeSpaces,
} from '@weasel-js/stroke';
import type { GroupDrawCommand, PathDrawCommand } from './DrawCommand';
import { commandPaint } from './patterns/commandPaint';

/** A marker's own paint is resolved against its head's box, as a node's is
 *  against the node's. `null` for a paint that failed to resolve, a tile that
 *  cannot rasterize yet, apart from `undefined` for one that paints nothing. */
function resolvePaint(
  p: MarkerPaint | undefined, stroke: CommandStroke, fallback: MarkerPaint, head: PolygonPath,
): CommandPaint | undefined | null {
  const v = p ?? fallback;
  if (v === 'none') return undefined;
  if (v === 'line') return stroke.paint;
  return commandPaint(v, boundsOfPath(head));
}

/** `heads` as draw commands in `stroke`'s paint. A head whose fill and outline
 *  both resolve to no paint is dropped. */
export function headCommands(heads: readonly MarkerHead[], stroke: CommandStroke): PathDrawCommand[] {
  const out: PathDrawCommand[] = [];
  for (const { entry, path, size, space } of heads) {
    const fill = resolvePaint(entry.fill, stroke, 'line', path) ?? undefined;
    // A head built in a screen space is in world once placed, but its outline
    // width is still in that space's units — so it goes out as the screen
    // width it stands for, and is stroked as exactly as the line.
    const width = entry.outline ? entry.outline.width * size : 0;
    const outline = entry.outline
      ? { paint: resolvePaint(entry.outline.paint, stroke, 'line', path) ?? undefined, width: space ? { px: width * space.pxPerUnit } : width }
      : null;
    if (fill === undefined && (outline === null || outline.paint === undefined)) continue;
    out.push({
      kind: 'path',
      path,
      ...(fill ? { fill: { paint: fill } } : {}),
      ...(outline && outline.paint
        ? { stroke: { paint: outline.paint, width: outline.width, cap: 'round', join: 'round' } }
        : {}),
    });
  }
  return out;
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
 *  not resolve yet, so a cache of the draws knows to ask again. */
export function shapeDrawsFor(
  entry: MarkerEntry, shape: PolygonPath, size: number, stroke: CommandStroke,
): { draws: ShapeDraw[]; resolved: boolean } {
  const fillPaint = resolvePaint(entry.fill, stroke, 'line', shape);
  const ring = entry.outline || undefined;
  const outlinePaint = ring ? resolvePaint(ring.paint, stroke, 'line', shape) : undefined;
  return {
    draws: drawsFor(entry, shape, size, fillPaint ?? undefined, outlinePaint ?? undefined),
    resolved: fillPaint !== null && outlinePaint !== null,
  };
}

function drawsFor(
  entry: MarkerEntry, shape: PolygonPath, size: number, fill: CommandPaint | undefined, outline: CommandPaint | undefined,
): ShapeDraw[] {
  const fillLine = (entry.fill ?? 'line') === 'line';
  const ring = entry.outline || undefined;
  const outlineLine = (ring?.paint ?? 'line') === 'line';
  const stroked = outline && ring
    ? { paint: outline, width: ring.width * size, cap: 'round' as const, join: 'round' as const }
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

/** Every marker command for `path` under `stroke`; see `markerHeads`. A head `spaces` puts in a
 *  screen space is built there, as `resolveStrokeLengths` reports the spaces for a `{ px }` size. */
export function markerDrawCommands(
  path: Path,
  stroke: CommandStroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
): PathDrawCommand[] {
  return headCommands(markerHeads(path, stroke, strokeWidth, flattenTolerance, spaces), stroke);
}

/**
 * Every marker head for `path` under `stroke` as the renderer draws it. A draw in a head's own paint is
 * the head's shape at its anchor in a group that places it, so that paint, resolved against the unplaced
 * shape, turns with the head; a draw in the line's paint is the placed shape, its paint left in the
 * line's frame. `paints: 'own'` leaves out the draws in the line's paint, which `strokeToPath` holds
 * under `markers: 'line'`.
 */
export function placedMarkerCommands(
  path: Path,
  stroke: CommandStroke,
  strokeWidth: number,
  flattenTolerance: number | undefined,
  spaces: StrokeSpaces = {},
  paints: 'all' | 'own' = 'all',
): (PathDrawCommand | GroupDrawCommand)[] {
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const out: (PathDrawCommand | GroupDrawCommand)[] = [];
  for (const at of markerPlacements(path, stroke, strokeWidth, flattenTolerance, spaces)) {
    const shape = markerShape(at.entry, at.size, stroke, flattenTolerance);
    const [a, b, c, d, tx, ty] = markerPlacementMap(at);
    const map: Affine = [a, b, c, d, tx + (origin?.x ?? 0), ty + (origin?.y ?? 0)];
    for (const { cmd, inLineFrame } of shapeDraws(at.entry, shape, at.size, stroke)) {
      if (!inLineFrame) out.push({ kind: 'group', transform: mat3.fromAffine(map), children: [cmd] });
      else if (paints === 'all') out.push(placedDraw(cmd, map, at.space));
    }
  }
  return out;
}

/** A draw in the line's paint with its shape placed by `map`. An outline placed out of a screen space
 *  goes out as the screen width it stands for, as `headCommands` writes it. */
function placedDraw(cmd: PathDrawCommand, map: Affine, space: MarkerPlacement['space']): PathDrawCommand {
  const placed = { ...cmd, path: transformPath(cmd.path, map) };
  if (!cmd.stroke || !space) return placed;
  return { ...placed, stroke: { ...cmd.stroke, width: { px: (cmd.stroke.width as number) * space.pxPerUnit } } };
}

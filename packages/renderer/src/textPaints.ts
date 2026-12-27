import type { Rect } from '@weasel-js/geom';
import { isSolidPaint, type Paint } from '@weasel-js/paint';
import { evictRunsForRefill, type LaidOutRuns, type ResolvedRun } from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { outlineGeneration } from './cache/outlineGeneration';
import { paintDrawKindRegistry } from './paintKinds';
import { isRegisteredPaintKind } from './paintToLocalUnits';
import { commandFill, commandStroke } from './patterns/commandPaint';

type RunPaint = Pick<ResolvedRun, 'fill' | 'stroke'>;

/** Where a command's paints are placed: its box, a side absent where its layout decides it. */
interface PaintPlace { x: number; y: number; width?: number; height?: number }

interface PlacedPaints {
  originals: readonly RunPaint[];
  place: PaintPlace;
  /** {@link outlineGeneration} as the paints were placed, for a box measured with the faces. */
  faces?: string;
  /** The paint kinds' registry version as they were, where a paint's kind converts it. */
  kinds?: number;
}

/** What each run list's paints were placed from, for lists whose placing can change with the runs left alone: a box
 *  measured while a face loads, or a paint whose kind has not landed or is replaced. */
const placedOf = new WeakMap<readonly ResolvedRun[], PlacedPaints>();

const isSolid = (paint: Paint | null | undefined): boolean => paint == null || isSolidPaint(paint);
const converts = (paint: Paint | null | undefined): boolean => paint != null && isRegisteredPaintKind(paint);

function placedPaint({ fill, stroke }: RunPaint, box: Rect): RunPaint {
  return {
    fill: fill && !isSolid(fill.paint) ? commandFill(fill, box) : fill,
    stroke: stroke && !isSolid(stroke.paint) ? commandStroke(stroke, box) ?? undefined : stroke,
  };
}

function boxAt(place: PaintPlace, layout: () => LaidOutRuns): Rect {
  const { x, y, width, height } = place;
  if (width !== undefined && height !== undefined) return { x, y, width, height };
  const { lines, bounds } = layout();
  let left = 0, right = 0;
  if (width === undefined && lines.length > 0) {
    left = Infinity;
    right = -Infinity;
    for (const line of lines) {
      left = Math.min(left, line.x0);
      right = Math.max(right, line.x1 ?? line.x0 + bounds.width);
      // Tracking tighter than a glyph carries the pen back over it, so the line's end can fall short of its glyphs.
      for (const g of line.glyphs) {
        left = Math.min(left, g.x);
        right = Math.max(right, g.x + g.advance);
      }
    }
  }
  return { x: x + left, y, width: width ?? right - left, height: height ?? bounds.height };
}

/** Where the paints of `cmd`, built from runs, are placed: its alignment box, measured where it states no side. */
export function paintPlaceOf(cmd: TextDrawCommand): PaintPlace {
  const width = cmd.width ?? cmd.maxWidth;
  return { x: cmd.x, y: cmd.y, width: Number.isFinite(width) ? width : undefined, height: cmd.height };
}

/** Whether any of `runs` wears a paint whose place matters: a solid one has none. */
export function paintsNeedPlacing(runs: readonly ResolvedRun[]): boolean {
  for (const { fill, stroke } of runs) if (!isSolid(fill?.paint) || !isSolid(stroke?.paint)) return true;
  return false;
}

/** Place the authored paints of `runs` at `place`, in the runs, and note what they were placed from where that can
 *  change. `layout` lays the runs out, asked only where `place` leaves a side to measure. */
export function placeTextPaints(runs: ResolvedRun[], place: PaintPlace, layout: () => LaidOutRuns): void {
  const originals = runs.map(({ fill, stroke }) => ({ fill, stroke }));
  const placed: PlacedPaints = { originals, place };
  if (place.width === undefined || place.height === undefined) placed.faces = outlineGeneration();
  if (originals.some((p) => converts(p.fill?.paint) || converts(p.stroke?.paint))) {
    placed.kinds = paintDrawKindRegistry.getVersion();
  }
  const box = boxAt(place, layout);
  runs.forEach((run, i) => {
    const { fill, stroke } = placedPaint(originals[i], box);
    run.fill = fill;
    if (stroke !== run.stroke) run.stroke = stroke;
  });
  if (placed.faces !== undefined || placed.kinds !== undefined) placedOf.set(runs, placed);
  else placedOf.delete(runs);
}

/** Note that `runs` hold no paint {@link placeTextPaints} placed, whatever they held before. */
export function forgetTextPaints(runs: readonly ResolvedRun[]): void {
  placedOf.delete(runs);
}

/** Give what is noted of `from` to `to`, the list its runs were moved to. */
export function moveTextPaints(from: readonly ResolvedRun[], to: readonly ResolvedRun[]): void {
  const placed = placedOf.get(from);
  if (placed === undefined) placedOf.delete(to);
  else {
    placedOf.delete(from);
    placedOf.set(to, placed);
  }
}

/** Whether the paints of `runs` would be placed otherwise now; see {@link refreshTextPaints}. */
export function textPaintsStale(runs: readonly ResolvedRun[]): boolean {
  const placed = placedOf.get(runs);
  if (placed === undefined) return false;
  return (placed.faces !== undefined && placed.faces !== outlineGeneration())
    || (placed.kinds !== undefined && placed.kinds !== paintDrawKindRegistry.getVersion());
}

/** Place the paints of `runs` again, against the faces and paint kinds registered now. Forgets what the text caches hold
 *  for the runs, so call it before laying them out. */
export function refreshTextPaints(runs: readonly ResolvedRun[], layout: () => LaidOutRuns): void {
  const placed = placedOf.get(runs);
  if (placed === undefined) return;
  const faces = outlineGeneration(), kinds = paintDrawKindRegistry.getVersion();
  const box = boxAt(placed.place, layout);
  // Resolved whole before any is written: a tile registering tells subscribers, who may draw these runs.
  const paints = placed.originals.map((p) => placedPaint(p, box));
  evictRunsForRefill(runs);
  runs.forEach((run, i) => {
    const { fill, stroke } = paints[i];
    run.fill = fill;
    // Only the paint: a refit may have sized the stroke since.
    if (stroke !== run.stroke) run.stroke = stroke && run.stroke ? { ...run.stroke, paint: stroke.paint } : stroke;
  });
  if (placed.faces !== undefined) placed.faces = faces;
  if (placed.kinds !== undefined) placed.kinds = kinds;
}

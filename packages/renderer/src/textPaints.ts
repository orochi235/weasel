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

interface TextSource {
  resolve: () => readonly ResolvedRun[];
  fitted: boolean;
  generation: string;
}

interface TextRefresh {
  source?: TextSource;
  paints?: PlacedPaints;
  busy?: boolean;
}

const refreshOf = new WeakMap<readonly ResolvedRun[], TextRefresh>();

export function rememberTextSource(runs: readonly ResolvedRun[], source: TextSource | undefined): void {
  if (source) refreshOf.set(runs, { source });
  else refreshOf.delete(runs);
}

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
  if (placed.faces !== undefined || placed.kinds !== undefined || refreshOf.get(runs)?.source?.fitted) {
    const record = refreshOf.get(runs) ?? {};
    record.paints = placed;
    refreshOf.set(runs, record);
  }
}

/** Give the refresh record to the runs array receiving the staged text. */
export function moveTextRefresh(from: readonly ResolvedRun[], to: readonly ResolvedRun[]): void {
  const record = refreshOf.get(from);
  refreshOf.delete(from);
  if (record) refreshOf.set(to, record);
  else refreshOf.delete(to);
}

/** Publish a complete refresh only if its source is still the command's current text. */
export function refreshTextRuns(cmd: TextDrawCommand, layout: (cmd: TextDrawCommand, runs: TextDrawCommand['runs']) => LaidOutRuns): boolean {
  const runs = cmd.runs;
  const record = refreshOf.get(runs);
  if (!record || record.busy) return false;
  const { source, paints } = record;
  const faces = source || paints?.faces !== undefined ? outlineGeneration() : undefined;
  const kinds = paints?.kinds === undefined ? undefined : paintDrawKindRegistry.getVersion();
  const resolve = source !== undefined && source.generation !== faces;
  const place = paints !== undefined && (paints.faces !== undefined && paints.faces !== faces || paints.kinds !== kinds);
  if (!resolve && !place) return false;
  record.busy = true;
  try {
    const fresh = resolve ? source.resolve() : undefined;
    const staged = runs.map((run, i) => {
      const next = { ...run };
      if (fresh) {
        takeFaceFields(next, fresh[i]);
        if (source?.fitted) takeFitFields(next, fresh[i]);
      }
      return next;
    });
    const originals = paints && fresh && source?.fitted
      ? paints.originals.map(({ fill, stroke }, i) => ({ fill, stroke: fitStroke(stroke, fresh[i].stroke) }))
      : paints?.originals;
    if (paints && originals && (place || fresh && source?.fitted)) {
      const box = boxAt(paints.place, () => layout(cmd, staged));
      staged.forEach((run, i) => Object.assign(run, placedPaint(originals[i], box)));
    }
    if (cmd.runs !== runs || refreshOf.get(runs) !== record) return false;
    evictRunsForRefill(runs);
    staged.forEach((run, i) => { runs[i] = run; });
    if (source && faces !== undefined) source.generation = faces;
    if (paints) {
      if (originals) paints.originals = originals;
      if (paints.faces !== undefined) paints.faces = faces;
      if (paints.kinds !== undefined) paints.kinds = kinds;
    }
    return true;
  } finally {
    record.busy = false;
  }
}

function takeFaceFields(run: ResolvedRun, from: ResolvedRun): void {
  run.text = from.text;
  run.fontSize = from.fontSize;
  run.baselineShift = from.baselineShift;
  if (from.srcMap) run.srcMap = from.srcMap; else delete run.srcMap;
  if (from.sizeMap) run.sizeMap = from.sizeMap; else delete run.sizeMap;
  if (from.fontFeatures) run.fontFeatures = from.fontFeatures; else delete run.fontFeatures;
  if (from.strutSize !== undefined) run.strutSize = from.strutSize; else delete run.strutSize;
}

function takeFitFields(run: ResolvedRun, from: ResolvedRun): void {
  run.letterSpacing = from.letterSpacing;
  run.stroke = fitStroke(run.stroke, from.stroke);
}

function fitStroke(stroke: ResolvedRun['stroke'], fitted: ResolvedRun['stroke']): ResolvedRun['stroke'] {
  if (!stroke || !fitted) return stroke;
  const next = { ...stroke, width: fitted.width };
  if (fitted.dash) next.dash = fitted.dash; else delete next.dash;
  if (fitted.dashOffset !== undefined) next.dashOffset = fitted.dashOffset; else delete next.dashOffset;
  return next;
}

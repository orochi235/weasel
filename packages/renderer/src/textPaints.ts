import { createPart } from '@weasel-js/registry';
import type { Rect } from '@weasel-js/geom';
import { isSolidPaint, type Paint } from '@weasel-js/paint';
import type { LaidOutRuns, ResolvedRun } from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { outlineGeneration } from './cache/outlineGeneration';
import { commandFill, commandStroke } from './patterns/commandPaint';

type RunPaint = Pick<ResolvedRun, 'fill' | 'stroke'>;
interface MeasuredPaints {
  originals: RunPaint[];
  generation: string;
}
const textPaintsOf = createPart<TextDrawCommand, { measured?: MeasuredPaints }>(() => ({}));

const isSolid = (paint: Paint | null | undefined): boolean => paint == null || isSolidPaint(paint);

export function paintsResolved(runs: ResolvedRun[], box: Rect): ResolvedRun[] {
  for (const run of runs) {
    if (run.fill && !isSolid(run.fill.paint)) run.fill = commandFill(run.fill, box);
    if (run.stroke && !isSolid(run.stroke.paint)) run.stroke = commandStroke(run.stroke, box) ?? undefined;
  }
  return runs;
}

const knownWidth = (cmd: TextDrawCommand): number | undefined => {
  const width = cmd.width ?? cmd.maxWidth;
  return Number.isFinite(width) ? width : undefined;
};

function textPaintBox(cmd: TextDrawCommand, layout: () => LaidOutRuns): Rect {
  const width = knownWidth(cmd);
  if (width !== undefined && cmd.height !== undefined) return { x: cmd.x, y: cmd.y, width, height: cmd.height };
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
  return { x: cmd.x + left, y: cmd.y, width: width ?? right - left, height: cmd.height ?? bounds.height };
}

export function rememberTextPaints(cmd: TextDrawCommand, layout: () => LaidOutRuns): void {
  const paints = textPaintsOf(cmd);
  delete paints.measured;
  if (cmd.runs.every((r) => isSolid(r.fill?.paint) && isSolid(r.stroke?.paint))) return;
  if (knownWidth(cmd) === undefined || cmd.height === undefined) {
    const originals = cmd.runs.map(({ fill, stroke }) => ({ fill, stroke }));
    paints.measured = { originals, generation: outlineGeneration() };
  }
  paintsResolved(cmd.runs, textPaintBox(cmd, layout));
}

export function refreshTextPaints(cmd: TextDrawCommand, layout: LaidOutRuns): void {
  const held = textPaintsOf(cmd).measured;
  if (!held) return;
  const generation = outlineGeneration();
  if (held.generation === generation) return;
  held.originals.forEach(({ fill, stroke }, index) => {
    cmd.runs[index].fill = fill;
    cmd.runs[index].stroke = stroke;
  });
  paintsResolved(cmd.runs, textPaintBox(cmd, () => layout));
  held.generation = generation;
}

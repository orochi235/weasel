/**
 * Build a `TextDrawCommand`. `textCommandFromPose` is the command for a text
 * node; `textCommand` takes a plain string and wraps it in one run;
 * `textCommandFromRuns` takes the styled runs directly, for text that has no
 * pose. All three resolve through `resolveTextStyle` + `resolveRuns` — a
 * caller that assembles the command by hand is one field away from a
 * silently different result.
 *
 * `paint` is the node's `data.fill` / `data.stroke`. A caller with no node —
 * a HUD widget, a debug overlay — states its color on the run instead.
 *
 * `scale` is the view scale a `{ px }` `fontSize` or `letterSpacing` resolves
 * against — for a world-space layer, the mean of `view.scale.x` and
 * `view.scale.y`. It has to be applied here and not at draw time, because a
 * screen-pixel size moves the glyph advances and so the wrap points.
 */

import type { DrawCommand, TextDrawCommand } from './index';
import type { TextPaint, TextPose, TextStyle } from '@weasel-js/text';
import { DEFAULT_TEXT_STYLE, resolveTextStyleInto, textPoseLayoutInput } from '@weasel-js/text';
import { layoutRuns, resolveRunsInto } from '@weasel-js/text';
import type { ResolvedRun, StyledRun } from '@weasel-js/text';
import type { TextVerticalAlign, ResolvedTextStyle } from '@weasel-js/text';
import { noteTextRefill } from './textBounds';
import { layoutOptsOf } from './textLayout';
import { ownStyle } from './textInputs';
import { rememberAuthoredRuns, rememberPoseRuns } from './textRuns';
import { outlineGeneration } from './cache/outlineGeneration';
import { forgetTextPaints, paintPlaceOf, paintsNeedPlacing, placeTextPaints } from './textPaints';

/** The styles builds in progress resolve into, by nesting depth: resolving runs asks the shaper, which may build a
 *  command of its own. */
const resolvedStyles: ResolvedTextStyle[] = [];
let building = 0;

/** A style of this build's own, until it gives it back by lowering `building`. */
const takeStyle = (): ResolvedTextStyle => (resolvedStyles[building++] ??= { ...DEFAULT_TEXT_STYLE });

/** Build a draw command from styled runs, for text with no pose. `style`
 *  supplies the defaults each run inherits; the rest match `textCommand`. */
export function textCommandFromRuns(
  x: number,
  y: number,
  runs: readonly StyledRun[],
  style?: TextStyle,
  maxWidth?: number,
  height?: number,
  verticalAlign?: TextVerticalAlign,
  paint?: TextPaint,
  width?: number,
  scale = 1,
): TextDrawCommand {
  return fillFromRuns(blankCommand(runs.length, style),
    x, y, runs, style, maxWidth, height, verticalAlign, paint, width, scale);
}

/** A command with every field in place, for a build to write. */
const blankCommand = (runs: number, style?: TextStyle): TextDrawCommand => ({
  kind: 'text', x: 0, y: 0,
  // Sized up front: growing `[]` gives even a one-run array room for 17.
  runs: new Array<ResolvedRun>(runs),
  align: undefined, direction: undefined, justify: undefined, maxWidth: undefined, style: ownStyle(style),
  height: undefined, verticalAlign: undefined, width: undefined,
});

/** Write a build into `cmd`. */
function fillFromRuns(
  cmd: TextDrawCommand,
  x: number,
  y: number,
  runs: readonly StyledRun[],
  style: TextStyle | undefined,
  maxWidth: number | undefined,
  height: number | undefined,
  verticalAlign: TextVerticalAlign | undefined,
  paint: TextPaint | undefined,
  width: number | undefined,
  scale: number,
): TextDrawCommand {
  const generation = outlineGeneration();
  const scratch = takeStyle();
  try {
    const resolved = resolveTextStyleInto(scratch, style, paint, scale);
    cmd.x = x;
    cmd.y = y;
    cmd.runs = resolveRunsInto(cmd.runs, runs, resolved, scale);
    rememberAuthoredRuns(cmd.runs, runs, resolved, scale, generation);
    cmd.align = resolved.align;
    cmd.direction = resolved.direction;
    cmd.justify = resolved.align === 'justify';
    cmd.maxWidth = maxWidth;
    cmd.style = ownStyle(style, cmd.style);
    cmd.height = height;
    cmd.verticalAlign = verticalAlign;
    cmd.width = width;
  } finally {
    building--;
  }
  // Most text is solid, and a refill every frame allocates nothing for it here.
  if (paintsNeedPlacing(cmd.runs)) placeRunPaints(cmd);
  else forgetTextPaints(cmd.runs);
  return cmd;
}

function placeRunPaints(cmd: TextDrawCommand): void {
  placeTextPaints(cmd.runs, paintPlaceOf(cmd), () => layoutRuns(cmd.runs, layoutOptsOf(cmd)));
}

/**
 * {@link textCommandFromRuns} into `cmd`, an earlier result of it that the
 * caller owns, refilled in place along with its runs and returned. For text
 * rewritten every frame: call `evictRunsForRefill(cmd.runs)` first, and anything still
 * holding `cmd` sees the new text.
 */
export function textCommandFromRunsInto(
  cmd: TextDrawCommand,
  x: number,
  y: number,
  runs: readonly StyledRun[],
  style?: TextStyle,
  maxWidth?: number,
  height?: number,
  verticalAlign?: TextVerticalAlign,
  paint?: TextPaint,
  width?: number,
  scale = 1,
): TextDrawCommand {
  fillFromRuns(cmd, x, y, runs, style, maxWidth, height, verticalAlign, paint, width, scale);
  // Cells of the text it held.
  if (cmd.inkCells) cmd.inkCells = undefined;
  noteTextRefill(cmd);
  return cmd;
}

/** Build a draw command for a single unstyled string. Text is laid out with
 *  the registered font's metrics, wrapped at `maxWidth`, aligned across
 *  `width` (default `maxWidth`) and within `height` when `verticalAlign` is
 *  given. */
export function textCommand(
  x: number,
  y: number,
  text: string,
  style?: TextStyle,
  maxWidth?: number,
  height?: number,
  verticalAlign?: TextVerticalAlign,
  paint?: TextPaint,
  width?: number,
  scale = 1,
): DrawCommand {
  return textCommandFromRuns(
    x, y, [{ text }], style, maxWidth, height, verticalAlign, paint, width, scale,
  );
}

/**
 * The draw command for a text pose. Its wrap width, alignment box and runs
 * come from `textPoseLayoutInput`, so the renderer lays it out into exactly
 * the lines `layoutTextPose` reports for the same pose. A command built while
 * a face it reads loads follows the face once it lands, the next time it is
 * laid out: its small capitals, script sizes and shrink-to-fit scale.
 *
 * Each run's paints are resolved against the pose box the way every other
 * node's are — a `'bounds'` paint mapped onto it, a pattern spec swapped for
 * its texture — since the renderer can do neither.
 */
export function textCommandFromPose(pose: TextPose, scale = 1): TextDrawCommand {
  const generation = outlineGeneration();
  const { runs, opts, style } = textPoseLayoutInput(pose, scale);
  rememberPoseRuns(runs, pose, style, scale, generation);
  const { x, y, width, height } = pose;
  if (paintsNeedPlacing(runs)) placeTextPaints(runs, { x, y, width, height }, () => layoutRuns(runs, opts));
  return {
    kind: 'text',
    x: pose.x,
    y: pose.y,
    runs,
    align: opts.align,
    direction: opts.direction,
    justify: opts.justify,
    maxWidth: opts.maxWidth,
    width: opts.alignWidth,
    style: ownStyle(pose.style),
    height: pose.height,
    verticalAlign: pose.verticalAlign,
  };
}

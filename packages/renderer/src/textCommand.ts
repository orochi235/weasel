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
import { evictRunsForRefill, layoutRuns, resolveRunsInto } from '@weasel-js/text';
import type { ResolvedRun, StyledRun } from '@weasel-js/text';
import type { TextVerticalAlign, ResolvedTextStyle } from '@weasel-js/text';
import { noteTextRefill } from './textBounds';
import { layoutOptsOf } from './textLayout';
import { createPart } from '@weasel-js/registry';
import { ownStyle } from './textInputs';
import { moveAuthoredRuns, rememberAuthoredRuns, rememberPoseRuns } from './textRuns';
import { outlineGeneration } from './cache/outlineGeneration';
import { forgetTextPaints, moveTextPaints, paintPlaceOf, paintsNeedPlacing, placeTextPaints } from './textPaints';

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

/** Write a build into `cmd`, which nothing else holds yet. */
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
 * holding `cmd` sees the new text, or, drawing it while the refill is built, the whole old one.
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
  const spare = spareOf(cmd);
  // Taken for the build: a subscriber it tells of a new tile may refill `cmd` too.
  const staged = spare.staged ?? blankCommand(runs.length, style);
  spare.staged = undefined;
  try {
    fillFromRuns(staged, x, y, runs, style, maxWidth, height, verticalAlign, paint, width, scale);
    publish(staged, cmd);
  } finally {
    spare.staged = staged;
  }
  return cmd;
}

/** The command each refilled one is built in before it takes the result, kept so a refill every frame reuses it. */
const spareOf = createPart((_cmd: TextDrawCommand): { staged?: TextDrawCommand } => ({}));

/** Move `staged`'s text into `cmd`, leaving `staged` the runs `cmd` held. Nothing here calls out, so no draw finds
 *  `cmd` between its texts. */
function publish(staged: TextDrawCommand, cmd: TextDrawCommand): void {
  const from = staged.runs, to = cmd.runs;
  // A draw while the refill was built may have laid the old runs out again.
  evictRunsForRefill(to);
  const count = from.length, held = to.length;
  for (let i = 0; i < Math.max(count, held); i++) {
    const old = to[i];
    if (i < count) to[i] = from[i];
    if (i < held) from[i] = old;
  }
  to.length = count;
  from.length = held;
  moveAuthoredRuns(from, to);
  moveTextPaints(from, to);
  cmd.x = staged.x;
  cmd.y = staged.y;
  cmd.align = staged.align;
  cmd.direction = staged.direction;
  cmd.justify = staged.justify;
  cmd.maxWidth = staged.maxWidth;
  cmd.style = staged.style;
  cmd.height = staged.height;
  cmd.verticalAlign = staged.verticalAlign;
  cmd.width = staged.width;
  // Cells of the text it held.
  if (cmd.inkCells) cmd.inkCells = undefined;
  noteTextRefill(cmd);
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

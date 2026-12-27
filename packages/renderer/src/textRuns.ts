import {
  resolveRuns, evictRunsForRefill, textPoseLayoutInput, toRuns,
  type ResolvedRun, type ResolvedTextStyle, type StyledRun, type TextPose,
} from '@weasel-js/text';
import { outlineGeneration } from './cache/outlineGeneration';
import { ownPose, ownRun } from './textInputs';

interface Remembered {
  /** The runs resolved again from what the list was made from, against the faces registered now. */
  resolve: () => readonly ResolvedRun[];
  /** Whether the list came from a pose, whose shrink-to-fit scale also sizes its tracking and strokes. */
  fitted: boolean;
  generation: string;
}

/** How each resolved run list can be resolved again, for lists whose text or sizes came from their faces. */
const authoredOf = new WeakMap<readonly ResolvedRun[], Remembered>();

/** Whether resolving `run` asks its face for small capitals or a script's size and shift. */
const readsFace = (run: StyledRun, style: ResolvedTextStyle): boolean =>
  (run.script ?? style.script) !== undefined || (run.fontVariantCaps ?? style.fontVariantCaps) === 'small-caps';

/** Note what `resolved` was made from, `generation` being {@link outlineGeneration} before it was. */
export function rememberAuthoredRuns(
  resolved: readonly ResolvedRun[], runs: readonly StyledRun[], style: ResolvedTextStyle, scale: number, generation: string,
): void {
  if (runs.some((r) => readsFace(r, style))) {
    // The style is a scratch.
    const own = runs.map(ownRun);
    const ownStyle = { ...style };
    authoredOf.set(resolved, { resolve: () => resolveRuns(own, ownStyle, scale), fitted: false, generation });
  } else {
    authoredOf.delete(resolved);
  }
}

/** Give what is noted of `from` to `to`, the list its runs were moved to. */
export function moveAuthoredRuns(from: readonly ResolvedRun[], to: readonly ResolvedRun[]): void {
  const authored = authoredOf.get(from);
  if (authored === undefined) authoredOf.delete(to);
  else {
    authoredOf.delete(from);
    authoredOf.set(to, authored);
  }
}

/**
 * Note that `resolved` is `textPoseLayoutInput(pose, scale).runs`, `style` being that call's style and `generation`
 * {@link outlineGeneration} before it was made. A pose's runs follow their faces where a run reads one, and wherever
 * the pose shrinks to fit, since the fitting scale is measured with the face's advances, a scale of 1 included.
 */
export function rememberPoseRuns(
  resolved: readonly ResolvedRun[], pose: TextPose, style: ResolvedTextStyle, scale: number, generation: string,
): void {
  const source = pose.runs && pose.runs.length > 0 ? pose.runs : pose.text;
  if (pose.fit !== 'shrink' && !toRuns(source).some((r) => readsFace(r, style))) {
    authoredOf.delete(resolved);
    return;
  }
  const own = ownPose(pose);
  authoredOf.set(resolved, { resolve: () => textPoseLayoutInput(own, scale).runs, fitted: true, generation });
}

/**
 * Bring what `runs` read from their faces up to the faces registered now: a list resolved while its face loaded holds
 * synthesized small capitals, default script sizes, and a fitting scale measured with the fallback's advances. Paints
 * are left alone, which `refreshTextPaints` keeps.
 */
export function refreshRuns(runs: readonly ResolvedRun[]): void {
  const authored = authoredOf.get(runs);
  if (authored === undefined) return;
  const generation = outlineGeneration();
  if (authored.generation === generation) return;
  authored.generation = generation;
  const fresh = authored.resolve();
  evictRunsForRefill(runs);
  runs.forEach((run, i) => {
    takeFaceFields(run, fresh[i]);
    if (authored.fitted) takeFitFields(run, fresh[i]);
  });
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

/** What a fitting scale sizes beyond the face's fields: the tracking and the stroke's weight. The stroke's paint stays
 *  the one already resolved against the pose box. */
function takeFitFields(run: ResolvedRun, from: ResolvedRun): void {
  run.letterSpacing = from.letterSpacing;
  if (!run.stroke || !from.stroke) return;
  const stroke = { ...run.stroke, width: from.stroke.width };
  if (from.stroke.dash) stroke.dash = from.stroke.dash; else delete stroke.dash;
  if (from.stroke.dashOffset !== undefined) stroke.dashOffset = from.stroke.dashOffset; else delete stroke.dashOffset;
  run.stroke = stroke;
}

import {
  resolveRuns, textPoseLayoutInput, toRuns,
  type ResolvedRun, type ResolvedTextStyle, type StyledRun, type TextPose,
} from '@weasel-js/text';
import { ownPose, ownRun } from './textInputs';

import { rememberTextSource } from './textPaints';

/** Whether resolving `run` asks its face for small capitals or a script's size and shift. */
const readsFace = (run: StyledRun, style: ResolvedTextStyle): boolean =>
  (run.script ?? style.script) !== undefined || (run.fontVariantCaps ?? style.fontVariantCaps) === 'small-caps';

/** Note what `resolved` was made from, `generation` being `outlineGeneration` before it was. */
export function rememberAuthoredRuns(
  resolved: readonly ResolvedRun[], runs: readonly StyledRun[], style: ResolvedTextStyle, scale: number, generation: string,
): void {
  if (runs.some((r) => readsFace(r, style))) {
    // The style is a scratch.
    const own = runs.map(ownRun);
    const ownStyle = { ...style };
    rememberTextSource(resolved, { resolve: () => resolveRuns(own, ownStyle, scale), fitted: false, generation });
  } else {
    rememberTextSource(resolved, undefined);
  }
}

/**
 * Note that `resolved` is `textPoseLayoutInput(pose, scale).runs`, `style` being that call's style and `generation`
 * `outlineGeneration` before it was made. A pose's runs follow their faces where a run reads one, and wherever
 * the pose shrinks to fit, since the fitting scale is measured with the face's advances, a scale of 1 included.
 */
export function rememberPoseRuns(
  resolved: readonly ResolvedRun[], pose: TextPose, style: ResolvedTextStyle, scale: number, generation: string,
): void {
  const source = pose.runs && pose.runs.length > 0 ? pose.runs : pose.text;
  if (pose.fit !== 'shrink' && !toRuns(source).some((r) => readsFace(r, style))) {
    rememberTextSource(resolved, undefined);
    return;
  }
  const own = ownPose(pose);
  rememberTextSource(resolved, { resolve: () => textPoseLayoutInput(own, scale).runs, fitted: true, generation });
}

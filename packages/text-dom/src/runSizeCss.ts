/**
 * A run's relative size and its rise as the overlay's CSS. The canvas scales a run's `fontScale` and script, and
 * raises its shift, from the node's own size, while the overlay's font size also carries a node-level script's; so
 * these are written against the node's size, which `placeOverlay` sets on the overlay as `NODE_SIZE_PROPERTY`.
 * Outside an overlay, the size the span sits in stands in for it.
 */

import { scriptMetricsFor, type resolveRunFace, type StyledRun } from '@weasel-js/text';
import { SCRIPT_ATTR } from './runStyle';

/** The node's font size, unscripted, as a CSS length in the overlay's own pixels. */
export const NODE_SIZE_PROPERTY = '--weasel-node-size';

/** `n` times the node's font size. */
export const nodeEms = (n: number): string => `calc(var(${NODE_SIZE_PROPERTY}, 1em) * ${n})`;

/**
 * A run's script and baseline shift as the canvas sets them: a script at its face's preset size, unless the run sizes
 * itself, and the rise, the shift or else the preset's, as a fraction of the node's size.
 */
export function writeRise(span: HTMLElement, run: StyledRun, face: ReturnType<typeof resolveRunFace>): void {
  const { script } = run;
  const preset = script == null ? undefined : scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[script];
  if (script != null) span.setAttribute(SCRIPT_ATTR, script);
  if (preset && run.fontSize == null && run.fontScale == null) span.style.fontSize = nodeEms(preset.size);
  const shift = run.baselineShift ?? preset?.shift;
  if (shift === undefined) return;
  const scale = run.fontSize != null ? undefined : run.fontScale ?? preset?.size ?? 1;
  // A relatively sized span's own em is a fixed share of the node's size; an absolutely sized one's is not.
  span.style.verticalAlign = scale !== undefined && scale > 0 ? `${shift / scale}em` : nodeEms(shift);
}

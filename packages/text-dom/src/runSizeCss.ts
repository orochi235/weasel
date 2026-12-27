/**
 * A run's relative size and its rise as the overlay's CSS. The canvas scales a run's `fontScale` and script, and
 * raises its shift, from the node's own size and baseline, while the overlay's font size and line also carry a
 * node-level script's; so these are written against the node's size and rise, which `placeOverlay` sets on the
 * overlay as `NODE_SIZE_PROPERTY` and `NODE_RISE_PROPERTY`. Outside an overlay, the size the span sits in stands in
 * for the size, or on a span with a size of its own, which has no em to read it by, the node size the caller gives;
 * and the rise is none.
 */

import type { ScreenLength } from '@weasel-js/paint';
import { scriptMetricsFor, type resolveRunFace, type StyledRun } from '@weasel-js/text';
import { INHERITED_SCRIPT_ATTR, SCRIPT_ATTR } from './runEmphasis';

/** The node's font size, unscripted, as a CSS length in the overlay's own pixels. */
export const NODE_SIZE_PROPERTY = '--weasel-node-size';

/** How far a node-level script raises the overlay's line, as a CSS length in the overlay's own pixels. */
export const NODE_RISE_PROPERTY = '--weasel-node-rise';

/** The overlay's screen pixels per world unit, which `placeOverlay` sets. */
export const ZOOM_PROPERTY = '--weasel-zoom';

/** A world length as CSS pixels, or a `{ px }` one divided by the zoom the overlay is drawn at. */
export const cssLength = (v: ScreenLength): string =>
  (typeof v === 'number' ? `${v}px` : `calc(${v.px}px / var(${ZOOM_PROPERTY}, 1))`);

/** `n` times the node's font size. */
export const nodeEms = (n: number): string => `calc(var(${NODE_SIZE_PROPERTY}, 1em) * ${n})`;

/**
 * A run's script and baseline shift as the canvas sets them: a script at its face's preset size, unless the run sizes
 * itself, and the rise, the shift or else the preset's, as a fraction of the node's size from the node's own
 * baseline, so a run's script or shift replaces a node-level script's rather than adding to it. `node` is what the run
 * inherits.
 */
export function writeRise(
  span: HTMLElement, run: StyledRun, face: ReturnType<typeof resolveRunFace>,
  node: { readonly script?: StyledRun['script']; readonly fontSize: ScreenLength },
): void {
  const inherited = node.script;
  const script = run.script ?? inherited;
  const preset = script == null ? undefined : scriptMetricsFor(face.fontFamily, face.fontWeight, face.fontStyle)[script];
  if (script != null) span.setAttribute(SCRIPT_ATTR, run.script ?? '');
  if (run.script == null && inherited != null) span.setAttribute(INHERITED_SCRIPT_ATTR, inherited);
  if (preset && run.fontSize == null && run.fontScale == null) span.style.fontSize = nodeEms(preset.size);
  const shift = run.baselineShift ?? preset?.shift;
  if (shift === undefined) return;
  // A span that scales the node's size itself has a fixed share of it as its em; any other's em is not.
  const scale = run.fontSize != null ? undefined : run.fontScale ?? preset?.size;
  const rise = scale !== undefined && scale > 0 ? `${shift / scale}em` : `var(${NODE_SIZE_PROPERTY}, ${run.fontSize != null ? cssLength(node.fontSize) : '1em'}) * ${shift}`;
  span.style.verticalAlign = `calc(${rise} - var(${NODE_RISE_PROPERTY}, 0px))`;
}

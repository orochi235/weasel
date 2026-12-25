/**
 * What an `.lbx` object states of a stroke and of a run of text. A command that sets anything `lost` here is drawn as an
 * image instead, so nothing reports the sentences. `coverage.test.ts` holds the writer to them.
 */
import { dashPattern, strokeHasInk, type CommandStroke, type TrimAt } from '@weasel-js/paint';
import type { Coverage } from '@weasel-js/registry';
import type { ResolvedRun } from '@weasel-js/text';

/** Whether a trim end at `at` sits at or past the path's `edge` end (0 or 1); a length, anchor or subpath needs the path to say. */
function drawsWhole(at: TrimAt, edge: 0 | 1): boolean {
  return typeof at === 'number' && (edge === 0 ? at <= 0 : at >= 1);
}

const HEADS = { lost: 'no marker is a P-touch line end' } as const;
const ONE_WIDTH = 'a pen has one width';

/** A stroke, as a pen. */
export const STROKE: Coverage<CommandStroke> = {
  paint: 'kept', width: 'kept', cap: 'kept', join: 'kept', miterLimit: 'kept', align: 'kept',
  dash: { lost: 'a pen\'s dashes are P-touch\'s own', unless: (v) => dashPattern(v) === 'solid' },
  dashOffset: { inert: 'shifts a dash, and a dashed stroke is an image' },
  // Read as the renderer's resolveTrim reads it: omitted ends default to 0 and 1, and a number clamps to the path.
  trim: { lost: 'a pen draws all of its line', unless: (v) => drawsWhole(v.start ?? 0, 0) && drawsWhole(v.end ?? 1, 1) },
  markerStart: HEADS, markerMid: HEADS, markerEnd: HEADS,
  vertexColors: { lost: 'a pen has one color', unless: (v) => v.length === 0 },
  vertexWidths: { lost: ONE_WIDTH, unless: (v) => v.length === 0 },
  varyingWidthJoinThreshold: { inert: 'says how widths that vary join, and such a stroke is an image' },
  nib: { lost: ONE_WIDTH, unless: (v) => !(v.ratio < 1) },
};

/** A run of a text box, whose runs all share one face, size and color. */
export const RUN: Coverage<ResolvedRun> = {
  text: 'kept', fontFamily: 'kept', fontSize: 'kept', fontWeight: 'kept', fontStyle: 'kept', fill: 'kept', underline: 'kept', strikethrough: 'kept',
  srcMap: { inert: 'where the text came from, which an editor\'s caret reads' },
  sizeMap: { lost: 'a box has one size', unless: (v, run) => v.every((size) => size === run.fontSize) },
  stroke: { lost: 'text has no outline', unless: (v) => !strokeHasInk(v) },
  letterSpacing: { lost: 'letters are spaced by P-touch', unless: (v) => v === 0 },
  overline: { lost: 'text has no overline', unless: (v) => !v },
  baselineShift: { lost: 'a box has one baseline', unless: (v) => v === 0 },
  strutSize: { lost: 'a line is as tall as its text', unless: (v, run) => v === run.fontSize },
  rotate: { lost: 'letters stand upright', unless: (v) => v % 360 === 0 },
  fontFeatures: { lost: 'P-touch turns on no features', unless: (v) => v.length === 0 },
  // P-touch would draw the face's default forms.
  lang: { lost: 'a box names no language', unless: (v) => v === '' },
};

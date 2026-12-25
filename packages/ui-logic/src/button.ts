import { clamp, type Rect } from '@weasel-js/geom';
import {
  collapseLabelWhitespace, centeredBaseline, envFontWeight, envFamily, envPx, mirrorRect,
  type Constraints, type FontSpec, type MeasureEnv, type Measured, type TextExtent,
} from './measure';
import type { ControlSize } from './controlSize';

/** A button's size: a {@link ControlSize}, or `xs`, the dense chrome of a title bar, at `--wzl-control-h-xs`. Only
 *  a button takes `xs`; no other control has a design at that height. */
export type ButtonSize = ControlSize | 'xs';

/**
 * What a button shows, as every target reads it. `I` is how a target names an icon (a React node, a glyph name);
 * measuring only asks whether one is there.
 */
export interface ButtonFace<I = unknown> {
  /** The text measured for the label. A label that is not text passes its text content, or `''`. Absent, the
   *  button has no label part. */
  readonly label?: string;
  /** Default `'md'`. */
  readonly size?: ButtonSize;
  /** The button is its icon alone, `icon`, in a square box. */
  readonly iconOnly?: boolean;
  readonly icon?: I;
  readonly leadingIcon?: I;
  readonly trailingIcon?: I;
  /** A spinner stands in for the leading icon (the icon, when `iconOnly`). */
  readonly loading?: boolean;
  /** `label` as the runs it is set in, where part of it is set in another weight or style than the button's (a
   *  bold word). Their text joins to `label`. Absent, the whole label is set in the button's font. */
  readonly runs?: readonly LabelRun[];
  /** The label's drawn width in px, where the target knows it and its text cannot tell it, as with a font a
   *  stylesheet sets. It takes the place of the measured text's width. */
  readonly labelWidth?: number;
}

/** A change to the weight text is set in, applied in order from the button's own: a weight, or CSS's `bolder` and
 *  `lighter`, which step from the weight before. */
export type FontWeightStep = number | 'bolder' | 'lighter';

/** A stretch of a label set in its own font: its weight changes, in order from the button's, and whether it is
 *  italic. */
export interface LabelRun {
  readonly text: string;
  readonly weight?: readonly FontWeightStep[];
  readonly italic?: boolean;
}

/** `from` stepped by `step`, as CSS resolves a weight (`bolder` and `lighter` by css-fonts' table). */
function stepWeight(from: number, step: FontWeightStep): number {
  if (typeof step === 'number') return step;
  if (step === 'bolder') return from < 350 ? 400 : from < 550 ? 700 : from < 900 ? 900 : from;
  return from < 100 ? from : from < 550 ? 100 : from < 750 ? 400 : 700;
}

/** Each run's text as the label is laid out, its whitespace collapsed across the joined text rather than within
 *  each run, so a space at the end of one run and the start of the next is one space. Empty runs are dropped. */
function collapsedRuns(runs: readonly LabelRun[]): { run: LabelRun; text: string }[] {
  const chars = runs.flatMap((run) => Array.from(run.text, (c) => ({ c, run })));
  const out: { run: LabelRun; text: string }[] = [];
  let space: LabelRun | null = null;
  for (const { c, run } of chars) {
    if (/[ \t\n\r\f]/.test(c)) {
      space ??= run;
      continue;
    }
    // A space between words is kept, in the run it started in; one at either edge of the line is not.
    if (space && out.length > 0) push(out, space, ' ');
    space = null;
    push(out, run, c);
  }
  return out;
}

function push(out: { run: LabelRun; text: string }[], run: LabelRun, c: string): void {
  const last = out.at(-1);
  if (last?.run === run) last.text += c;
  else out.push({ run, text: c });
}

/** `face`'s label as it is measured and drawn: its white space collapsed, across its runs where it has them. */
function labelTextOf(face: ButtonFace): string {
  return face.runs ? collapsedRuns(face.runs).map((r) => r.text).join('') : collapseLabelWhitespace(face.label ?? '');
}

/** The extent of `face`'s label in `font`: its runs each in their own font, summed along the line. */
function labelExtent(face: ButtonFace, font: FontSpec, env: MeasureEnv): TextExtent {
  if (!face.runs) return env.text(labelTextOf(face), font);
  const parts = collapsedRuns(face.runs).map(({ run, text }) => env.text(text, {
    ...font,
    weight: (run.weight ?? []).reduce(stepWeight, font.weight ?? 400),
    ...(run.italic ? { style: 'italic' as const } : {}),
  }));
  if (parts.length === 0) return env.text('', font);
  const caps = parts.flatMap((p) => (p.capHeight === undefined ? [] : [p.capHeight]));
  return {
    width: parts.reduce((sum, p) => sum + p.width, 0),
    ascent: Math.max(...parts.map((p) => p.ascent)),
    descent: Math.max(...parts.map((p) => p.descent)),
    ...(caps.length > 0 ? { capHeight: Math.max(...caps) } : {}),
  };
}

/** One piece of a button, in the order it is laid out. */
export type ButtonPart = 'spinner' | 'icon' | 'leading' | 'label' | 'trailing';

const hasDecoration = (value: unknown): boolean => value != null && typeof value !== 'boolean' && value !== '';

/** Which parts `face` shows, in reading order. Both targets draw exactly these. */
export function buttonParts(face: ButtonFace): ButtonPart[] {
  if (face.iconOnly) return [face.loading ? 'spinner' : 'icon'];
  const out: ButtonPart[] = [];
  if (face.loading) out.push('spinner');
  else if (hasDecoration(face.leadingIcon)) out.push('leading');
  if (face.label !== undefined) out.push('label');
  if (hasDecoration(face.trailingIcon)) out.push('trailing');
  return out;
}

/** A button's sizes in px, read from its theme. */
export interface ButtonMetrics {
  readonly height: number;
  /** Inset of the content from each side. 0 on an icon-only button, which is square. */
  readonly padX: number;
  /** Between adjacent parts. */
  readonly gap: number;
  readonly iconSize: number;
  readonly spinnerSize: number;
  readonly font: FontSpec;
}

/** The spinner's drawn size at every button size. */
export const BUTTON_SPINNER_SIZE = 14;

/** Each size's tokens and defaults, as `Button.module.css`'s `.size_*` rules set them: a token's name, or px where a
 *  rule sets a length. */
const SIZES: Record<ButtonSize, { height: number | string; padX: number | string; icon: number; font: number | string }> = {
  xs: { height: '--wzl-control-h-xs', padX: '--wzl-space-2', icon: 12, font: '--wzl-font-size-sm' },
  sm: { height: '--wzl-control-h-sm', padX: '--wzl-space-4', icon: 12, font: '--wzl-font-size-sm' },
  md: { height: '--wzl-control-h', padX: '--wzl-space-6', icon: 14, font: '--wzl-font-size' },
};

/** The tokens a button of `size` is sized by: the same ones ui's `Button.module.css` lays it out with, so the DOM
 *  button and the HUD one agree in any theme. */
export function buttonMetrics(env: MeasureEnv, size: ButtonSize = 'md', iconOnly = false): ButtonMetrics {
  const z = SIZES[size];
  const height = envPx(env, '--wzl-button-h', z.height);
  return {
    height,
    padX: iconOnly ? 0 : envPx(env, '--wzl-button-pad-x', z.padX),
    gap: envPx(env, '--wzl-space-3'),
    iconSize: envPx(env, '--wzl-button-icon-size', z.icon),
    spinnerSize: BUTTON_SPINNER_SIZE,
    font: {
      family: envFamily(env),
      size: envPx(env, '--wzl-field-font-size', z.font),
      weight: envFontWeight(env, '--wzl-button-font-weight', envFontWeight(env, '--wzl-font-weight-medium', 500)),
    },
  };
}

/** Where each of a button's parts sits. */
export interface ButtonLayout {
  readonly parts: readonly { readonly part: ButtonPart; readonly rect: Rect }[];
  readonly metrics: ButtonMetrics;
  /** The label as measured, its white space collapsed: what a target draws in the `label` part. Empty with no label. */
  readonly labelText: string;
}

/**
 * A button's box: its control height, and its parts' widths plus gaps plus side padding (square when icon-only),
 * held to `c`. The parts are centered in the box, as flex centers them, in the env's reading direction. In a box too narrow for them, the label
 * gives up width first, down to none.
 */
export function measureButton(face: ButtonFace, c: Constraints, env: MeasureEnv): Measured<ButtonLayout> {
  const m = buttonMetrics(env, face.size, face.iconOnly);
  const parts = buttonParts(face);
  let text: TextExtent | null = null;
  const widths = parts.map((p) => {
    if (p === 'spinner') return m.spinnerSize;
    if (p !== 'label') return m.iconSize;
    text = labelExtent(face, m.font, env);
    return face.labelWidth ?? text.width;
  });
  const gaps = Math.max(0, parts.length - 1) * m.gap;
  const content = widths.reduce((a, b) => a + b, 0) + gaps;
  const minSide = Math.max(c.minWidth, c.minHeight);
  const maxSide = Math.min(c.maxWidth, c.maxHeight);
  const side = face.iconOnly && minSide <= maxSide ? clamp(m.height, minSide, maxSide) : undefined;
  const width = side ?? clamp(face.iconOnly ? m.height : content + m.padX * 2, c.minWidth, c.maxWidth);
  const height = side ?? clamp(m.height, c.minHeight, c.maxHeight);

  const over = content - (width - m.padX * 2);
  const label = parts.indexOf('label');
  if (over > 0 && label >= 0) widths[label] = Math.max(0, widths[label]! - over);
  const fitted = widths.reduce((a, b) => a + b, 0) + gaps;

  // A label trimmed to its capitals is a box from cap height to baseline, so centering it centers the capitals.
  const cap = (text as TextExtent | null)?.capHeight;
  const labelHeight = cap ?? m.font.size;
  const rtl = env.direction?.() === 'rtl';
  let x = (width - fitted) / 2;
  const laid = parts.map((part, i) => {
    const w = widths[i]!;
    const h = part === 'label' ? labelHeight : part === 'spinner' ? m.spinnerSize : m.iconSize;
    const rect = { x, y: (height - h) / 2, width: w, height: h };
    x += w + m.gap;
    return { part, rect: rtl ? mirrorRect(rect, width) : rect };
  });
  // Untrimmed, the label's line height is its font size: the DOM button sets `line-height: 1`.
  const baseline = !text ? height : cap !== undefined ? (height + cap) / 2 : centeredBaseline(height, m.font.size, text);
  return { width, height, baseline, layout: { parts: laid, metrics: m, labelText: label >= 0 ? labelTextOf(face) : '' } };
}

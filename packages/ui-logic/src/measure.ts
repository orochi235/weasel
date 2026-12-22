import type { Rect } from '@weasel-js/geom';

/** The sizes a box may take, in CSS px. `Infinity` for a max leaves that axis free. */
export interface Constraints {
  readonly minWidth: number;
  readonly maxWidth: number;
  readonly minHeight: number;
  readonly maxHeight: number;
}

/** No bound on either axis: a box at its own size. */
export const UNBOUNDED: Constraints = { minWidth: 0, maxWidth: Infinity, minHeight: 0, maxHeight: Infinity };

/** Exactly `width` by `height`: a box placed into a fixed rectangle. */
export function exactly(width: number, height: number): Constraints {
  return { minWidth: width, maxWidth: width, minHeight: height, maxHeight: height };
}

/** Exactly `width` wide and as tall as the box likes: a box filling its column. */
export function fixedWidth(width: number): Constraints {
  return { minWidth: width, maxWidth: width, minHeight: 0, maxHeight: Infinity };
}

/** The font a run of text is measured in. `family` is a CSS font-family list; a target that draws with
 *  fonts of its own maps it onto one. */
export interface FontSpec {
  readonly family?: string;
  readonly size: number;
  readonly weight?: number;
  /** Default `'normal'`. */
  readonly style?: 'normal' | 'italic';
  /** Request tabular figures where the target draws them. The HUD uses its font's default figures. */
  readonly tabular?: boolean;
  /** Request vertical-rl with mixed glyph orientation. The HUD only draws horizontal runs. */
  readonly vertical?: boolean;
}

/** A run of text's advance along its own run and the ascent and descent its line is set with, in px. */
export interface TextExtent {
  readonly width: number;
  readonly ascent: number;
  readonly descent: number;
  /** A flat capital's height above the baseline, where the target trims a control's label to it (the DOM's
   *  `text-box: trim-both cap alphabetic`). Absent, a label is set in its whole line box. */
  readonly capHeight?: number;
}

/**
 * What measuring reads from where the component is drawn: its theme's tokens and its text metrics. A DOM element's
 * computed style answers it, and so does a HUD's resolved theme and font atlas, which is what lets one `measure`
 * serve both.
 */
export interface MeasureEnv {
  /** A token's value (`'28px'`, `'500'`), or undefined where nothing sets it. */
  token(name: string): string | undefined;
  text(text: string, font: FontSpec): TextExtent;
  /** The family the target sets its text in, where it takes one from around it: a DOM element's computed
   *  `font-family`, which its container chose. A target with none, such as a HUD, draws in `--wzl-font-ui`. */
  family?(): string | undefined;
  /** Which way the target reads: a DOM element's computed `direction`. Absent, left to right. */
  direction?(): InlineDirection;
}

/** Which way a line reads, and so which side its first part is on. */
export type InlineDirection = 'ltr' | 'rtl';

/** `r` in a box `width` wide laid out from its right side: where a part measured from the left sits in one that reads
 *  right to left. */
export function mirrorRect(r: Rect, width: number): Rect {
  return { x: width - r.x - r.width, y: r.y, width: r.width, height: r.height };
}

/** A CSS number, as `1e+21`, `-.5`, and `+3` are, with an optional `px` in either case. */
const PX_LENGTH = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)(px)?$/i;

/** A px token as a number, a unitless zero included: `name`, else `fallback`. Throws where neither is a px length, since silently reading
 *  0 collapses whatever the token sizes. */
export function envPx(env: MeasureEnv, name: string, fallback?: number | string): number {
  const raw = env.token(name)?.trim();
  const m = raw ? PX_LENGTH.exec(raw) : null;
  if (m) {
    const n = Number(m[1]);
    if (n === 0) return 0;
    if (m[2] && Number.isFinite(n)) return n;
  }
  if (typeof fallback === 'number') return fallback;
  if (typeof fallback === 'string') return envPx(env, fallback);
  throw new Error(`envPx: ${name} is not a px length (${raw ?? 'unset'})`);
}

/** A CSS number with no unit. */
const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i;

/** A unitless numeric token, else `fallback`: a length or a percentage is not a multiplier, so it falls back too. */
export function envNumber(env: MeasureEnv, name: string, fallback: number): number {
  const raw = env.token(name)?.trim();
  const n = raw && CSS_NUMBER.test(raw) ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/** A font-weight token as the number CSS draws it at, `normal` and `bold` included, else `fallback`: a weight
 *  outside 1–1000, or `bolder` and `lighter`, which resolve against an inherited weight a token cannot see. */
export function envFontWeight(env: MeasureEnv, name: string, fallback: number): number {
  const raw = env.token(name)?.trim().toLowerCase();
  if (raw === 'normal') return 400;
  if (raw === 'bold') return 700;
  const n = envNumber(env, name, NaN);
  return n >= 1 && n <= 1000 ? n : fallback;
}

/** Collapsible CSS whitespace becomes a single space, with none at the line edges. */
export function collapseLabelWhitespace(text: string): string {
  return text.replace(/[ \t\n\r\f]+/g, ' ').replace(/^ | $/g, '');
}

/** The family text is measured in: the one the target sets its text in, else the UI face's token. */
export function envFamily(env: MeasureEnv): string | undefined {
  return env.family?.() || env.token('--wzl-font-ui');
}

/** A box's size, its first baseline, and where its parts sit inside it. */
export interface Measured<L> {
  readonly width: number;
  readonly height: number;
  /** From the box's top to its first line of text's alphabetic baseline, as CSS `align-items: baseline` reads
   *  it; the bottom edge for a box with no text. */
  readonly baseline: number;
  /** Where each part sits, relative to the box's top left whichever way the target reads: one that reads right to
   *  left has its first part at the right. Its shape is the component's own. */
  readonly layout: L;
}

/**
 * The baseline of a line of text `lineHeight` tall centered in a box `boxHeight` tall, from the box's top: CSS's
 * half-leading model, the line's ascent and descent centered inside its line height.
 */
export function centeredBaseline(boxHeight: number, lineHeight: number, extent: TextExtent): number {
  const top = (boxHeight - lineHeight) / 2;
  return top + (lineHeight - (extent.ascent + extent.descent)) / 2 + extent.ascent;
}

/** `r` moved by `(dx, dy)`. */
export function offsetRect(r: Rect, dx: number, dy: number): Rect {
  return { x: r.x + dx, y: r.y + dy, width: r.width, height: r.height };
}

/**
 * The one contract a control implements on every target it is drawn on: measure, then draw.
 *
 * - `measure` is shared code. It reads only `state` and the target's {@link MeasureEnv}, so a DOM component and a HUD
 *   widget measuring the same state in the same theme answer the same box, and a host can lay either out before it
 *   exists.
 * - `draw` is per target, and its output is the target's own: a React element for the DOM, draw commands for a
 *   HUD. It is not handed the measured box. A target that positions by coordinates (a HUD) calls `measure` itself
 *   with its bounds as {@link exactly}; a DOM target lays its parts out with CSS from the same tokens `measure`
 *   reads, which a measure-to-DOM test holds it to. A paint sink shared by both was the alternative, and it would
 *   make the DOM rebuild by hand what its stylesheet already says.
 *
 * Both halves read which parts `state` shows from one function the component exports (`buttonParts`,
 * `listMode`), so neither target can show a part the other lacks.
 */
export interface HeadlessComponent<S, L, T, O> {
  measure(state: S, constraints: Constraints, env: MeasureEnv): Measured<L>;
  draw(state: S, target: T): O;
}

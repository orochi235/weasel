import type { TextAlign, TextDirection } from '../../textStyle';
import type { BidiEngine } from '../bidi/bidiSeam';
import { registeredBidi } from '../bidi/bidiRegistry';
import type { TextShaper } from '../shaping/shaperSeam';
import { registeredShaper } from '../shaping/shaperRegistry';
import { DEFAULT_TAB_SIZE } from '../fitting/tabStops';

/** Options for `layoutRuns`. */
export interface LayoutRunsOptions {
  /** Wrap width. `Infinity` never wraps. */
  maxWidth: number;
  /**
   * Width of the box `center` / `right` resolve within, with `x = 0` its left
   * edge. Default `maxWidth`. Separate from it so a box can align text it does
   * not wrap. When both are infinite a line anchors on its own width instead:
   * `x = 0` is its midpoint (`center`) or right edge (`right`).
   */
  alignWidth?: number;
  lineHeight: number;
  /**
   * `start` / `end` resolve against `direction`; `left` / `right` are absolute
   * and ignore it, the way CSS `text-align` treats the same values. `justify`
   * is `justify: true` with the start edge.
   */
  align: TextAlign;
  /**
   * Spread each line that wrapped across `alignWidth`, widening its word gaps
   * (spaces between words; not leading or hanging trailing ones) by equal
   * shares of the slack. A line that closes its paragraph, or has no gap, or
   * no slack, keeps `align` — so `align` is CSS `text-align-last` here.
   * Implied by `align: 'justify'`. Default `false`.
   */
  justify?: boolean;
  /**
   * Bidi engine. Default: the one given to `registerBidi`. With neither, the
   * text lays out in logical order, which is correct for left-to-right text
   * and wrong for right-to-left text — see the warning this emits when it
   * detects the latter without one.
   */
  bidi?: BidiEngine;
  /**
   * Shaping engine. Default: the one given to `registerShaper`. With neither,
   * each code point is laid out as its own glyph and pairs are kerned, which
   * is wrong for scripts whose letters join or reorder, Arabic and Devanagari
   * among them.
   *
   * Small caps are settled before layout, by `resolveRuns`, which asks a
   * shaper whether a face has its own `smcp`. A caller overriding the shaper
   * here passes the same one to `resolveRuns`, or a face's small caps are
   * synthesized where this shaper would draw them, or left lowercase where it
   * cannot.
   */
  shaper?: TextShaper;
  /**
   * Reading direction: the base direction of the bidi analysis, and what
   * `start` / `end` resolve against. Default `'auto'`, each paragraph's own
   * first strong character, which only an engine can find: with none, `'auto'`
   * reads left to right.
   */
  direction?: TextDirection | 'auto';
  /**
   * Distance between tab stops, in spaces of the tab's own run (its advance
   * plus the run's tracking), as CSS `tab-size` counts it. A tab advances to
   * the next stop from the start of its line. Default 8.
   */
  tabSize?: number;
}

/** {@link LayoutRunsOptions} with every default filled in. */
export interface ResolvedLayoutOptions {
  maxWidth: number;
  alignWidth: number;
  lineHeight: number;
  align: TextAlign;
  justify: boolean;
  bidi: BidiEngine | null;
  shaper: TextShaper | null;
  direction: TextDirection | 'auto';
  tabSize: number;
}

/** Fill in the defaults `layoutRuns` lays out with: into `out`, when given. */
export function resolveLayoutOpts(
  opts: LayoutRunsOptions,
  out: ResolvedLayoutOptions = {
    maxWidth: 0, alignWidth: 0, lineHeight: 0, align: 'left', justify: false,
    bidi: null, shaper: null, direction: 'auto', tabSize: 0,
  },
): ResolvedLayoutOptions {
  out.maxWidth = opts.maxWidth;
  storeAlignWidth(out, opts);
  out.lineHeight = opts.lineHeight;
  out.align = opts.align;
  out.justify = opts.justify === true || opts.align === 'justify';
  out.bidi = layoutBidi(opts);
  out.shaper = layoutShaper(opts);
  out.direction = opts.direction ?? 'auto';
  out.tabSize = opts.tabSize ?? DEFAULT_TAB_SIZE;
  return out;
}

/** `opts`' align width, defaulted to its wrap width, into `out`. Stored on
 *  each branch: `alignWidth ?? maxWidth` joins a tagged field with a double
 *  one, and V8 boxed the join as a heap number every layout. */
export function storeAlignWidth(out: { alignWidth: number }, opts: LayoutRunsOptions): void {
  if (opts.alignWidth === undefined) out.alignWidth = opts.maxWidth;
  else out.alignWidth = opts.alignWidth;
}

/** The bidi engine `opts` lays out with: its own, else the registered one. */
export function layoutBidi(opts: LayoutRunsOptions): BidiEngine | null {
  return opts.bidi ?? registeredBidi();
}

/** The shaper `opts` lays out with: its own, else the registered one. */
export function layoutShaper(opts: LayoutRunsOptions): TextShaper | null {
  return opts.shaper ?? registeredShaper();
}

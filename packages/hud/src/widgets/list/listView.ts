import { rectContainsPointHalfOpen, type Rect } from '@weasel-js/geom';
import { fixedWidth, measureRowList, rowAtY, type RowListLayout } from '@weasel-js/ui-logic';
import { resolveTheme, weaselTheme, type ResolvedTheme } from '@weasel-js/theme';
import { DEFAULT_FONT_FAMILY } from '../../fonts/registerDefaultFont';
import { hudMeasureEnv } from '../../measureEnv';
import type { HudDrawCtx, WidgetBounds } from '../../widget';
import { hudListFace, type HudListState } from './drawList';

/** A list's box and its scroll: where it sits, how far its rows are scrolled, and what it measures to. Each method that
 *  changes them answers whether it did. */
export interface ListView {
  readonly bounds: WidgetBounds;
  readonly scrollTop: number;
  /** The list's parts, laid out at its width. */
  measure(faceOverride?: Pick<HudListState, 'cuts' | 'head'>): RowListLayout & { height: number };
  /** A height given fixes the list's height; one left out has it follow its rows. */
  setBounds(b: Omit<WidgetBounds, 'height'> & { height?: number }): void;
  /** The theme and direction a draw uses: a new one measures the list again. */
  theme(ctx: ListViewCtx): boolean;
  /** What the list draws changed: its height follows, and its scroll holds within its rows. */
  refit(): boolean;
  /** Scroll by `delta`, held within the rows. */
  scrollBy(delta: number): boolean;
  /** Scroll `r`, list-local, fully into view, moving as little as it can. */
  reveal(r: Rect | undefined): void;
  /** A canvas point in the rows' own space: from the list's top left, scroll applied. */
  local(x: number, y: number): { x: number; y: number };
  /** The row under a canvas point: only a row drawn in the bounds, since a scrolled-out one is clipped away. */
  rowAt(x: number, y: number): number | null;
  /** The rows run past the bounds. */
  overflows(): boolean;
}

/** What a list's layout reads of a draw. */
type ListViewCtx = Pick<HudDrawCtx, 'tokens' | 'defaultFont' | 'direction'>;

let builtIn: ResolvedTheme | null = null;

/** The built-in theme, resolved once. */
function builtInTokens(): ResolvedTheme {
  if (builtIn === null) builtIn = resolveTheme(weaselTheme);
  return builtIn;
}

/** The scroll that brings `r` into a view `viewH` tall from `top`, moving as little as it can, by CSS's `nearest`
 *  rule, which a focused DOM row scrolls by: a rect already in view, or covering it, stays; one that fits aligns its
 *  nearer edge; one taller than the view aligns its bottom from above and its top from below. Applying it twice is
 *  applying it once. */
export function scrollToShow(r: Rect, top: number, viewH: number): number {
  const above = r.y < top, below = r.y + r.height > top + viewH;
  if (above === below) return top;
  const fits = r.height <= viewH;
  return above === fits ? r.y : r.y + r.height - viewH;
}

/** A list's view of `face()`, placed by `at`, measured against the last draw's theme, or the built-in one before any
 *  draw. */
export function createListView(
  at: WidgetBounds & { fixedHeight: boolean }, face: () => Pick<HudListState, 'rows' | 'empty' | 'cuts' | 'head'>, fontFamily: string | undefined,
): ListView {
  let bounds: WidgetBounds = { x: at.x, y: at.y, width: at.width, height: at.height };
  let fixedHeight = at.fixedHeight;
  let scrollTop = 0;
  let lastCtx: ListViewCtx | null = null;

  const measure: ListView['measure'] = (faceOverride) => {
    const ctx = lastCtx ?? { tokens: builtInTokens(), defaultFont: DEFAULT_FONT_FAMILY };
    const state = face();
    const { rows, empty } = state;
    const input = faceOverride ? { rows, ...(empty !== undefined ? { empty } : {}), ...faceOverride } : state;
    const m = measureRowList(hudListFace(input), fixedWidth(bounds.width), hudMeasureEnv(ctx, fontFamily));
    return { ...m.layout, height: m.height };
  };
  const fit = (): boolean => {
    if (fixedHeight) return false;
    const h = measure().height;
    if (h === bounds.height) return false;
    bounds = { ...bounds, height: h };
    return true;
  };
  const holdScroll = (to: number): boolean => {
    const max = Math.max(0, measure().height - bounds.height);
    const next = Math.min(Math.max(0, to), max);
    if (next === scrollTop) return false;
    scrollTop = next;
    return true;
  };
  const refit = () => {
    const grew = fit();
    return holdScroll(scrollTop) || grew;
  };

  return {
    get bounds() { return bounds; },
    get scrollTop() { return scrollTop; },
    measure,
    setBounds(b) {
      fixedHeight = b.height !== undefined;
      bounds = { x: b.x, y: b.y, width: b.width, height: b.height ?? bounds.height };
      refit();
    },
    theme(ctx) {
      if (lastCtx?.tokens === ctx.tokens && lastCtx.defaultFont === ctx.defaultFont && lastCtx.direction === ctx.direction) return false;
      lastCtx = { tokens: ctx.tokens, defaultFont: ctx.defaultFont, ...(ctx.direction ? { direction: ctx.direction } : {}) };
      return refit();
    },
    refit,
    scrollBy: (delta) => holdScroll(scrollTop + delta),
    reveal(r) {
      if (r) holdScroll(scrollToShow(r, scrollTop, bounds.height));
    },
    local: (x, y) => ({ x: x - bounds.x, y: y - bounds.y + scrollTop }),
    rowAt: (x, y) => (rectContainsPointHalfOpen(bounds, x, y) ? rowAtY(measure(), y - bounds.y + scrollTop) : null),
    overflows: () => measure().height > bounds.height,
  };
}

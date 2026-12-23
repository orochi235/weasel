import type { DrawCommand } from '@weasel-js/core/renderer';
import { pathFromD } from '@weasel-js/core';
import type { MenuEntry, MenuRect } from '@weasel-js/menu';
import { menuRowAtY, menuRowSpans, type MenuPanelMetrics } from '@weasel-js/ui-logic';

/** A panel held to the canvas: `rect` on the canvas, showing its rows, `height` tall in all, from `scroll` down. */
export interface PanelView {
  readonly rect: MenuRect;
  readonly scroll: number;
  readonly height: number;
}

/** How far `v` scrolls at most: as far as its rows run past its foot. */
export const maxScroll = (v: Pick<PanelView, 'rect' | 'height'>): number => Math.max(0, v.height - v.rect.height);

/** How tall the mark is that `v` draws at an edge cutting rows off: half a row, or a quarter of a panel too short for
 *  that, so its rows keep at least half of it. */
export const scrollMark = (v: Pick<PanelView, 'rect'>, m: MenuPanelMetrics): number =>
  Math.min(Math.round(m.rowHeight / 2), v.rect.height / 4);

/** The edges of `v` that cut rows off: its top once scrolled down, its foot while rows run past it. */
export function cutEdges(v: PanelView): { top: boolean; bottom: boolean } {
  return { top: v.scroll > 0, bottom: v.scroll < maxScroll(v) };
}

/** The canvas rect `v` shows rows in: the panel, less the mark at each edge cutting rows off. */
export function rowWindow(v: PanelView, m: MenuPanelMetrics): MenuRect {
  const cut = cutEdges(v);
  const top = cut.top ? scrollMark(v, m) : 0;
  const bottom = cut.bottom ? scrollMark(v, m) : 0;
  return { x: v.rect.x, y: v.rect.y + top, width: v.rect.width, height: v.rect.height - top - bottom };
}

/** The part of a row, `h` tall at canvas `y`, that `v` shows: at least 1 px, at the nearest edge when it is hidden. */
export function shownSpan(v: PanelView, m: MenuPanelMetrics, y: number, h: number): { y: number; height: number } {
  const w = rowWindow(v, m);
  const top = Math.max(w.y, Math.min(y, w.y + w.height - 1));
  return { y: top, height: Math.max(1, Math.min(y + h, w.y + w.height) - top) };
}

/** Whether `v` shows any of row `index` of `entries`. */
export function showsRow(entries: readonly MenuEntry[], m: MenuPanelMetrics, v: PanelView, index: number): boolean {
  const r = menuRowSpans(entries, m)[index];
  if (!r) return false;
  const w = rowWindow(v, m);
  const y = v.rect.y + r.y - v.scroll;
  return y + r.h > w.y && y < w.y + w.height;
}

/** Index of the row of `entries` under canvas `y` in `v`, through its scroll; null over no row or over a mark. */
export function rowUnder(entries: readonly MenuEntry[], m: MenuPanelMetrics, v: PanelView, y: number): number | null {
  const w = rowWindow(v, m);
  if (y < w.y || y >= w.y + w.height) return null;
  return menuRowAtY(menuRowSpans(entries, m), y - v.rect.y + v.scroll);
}

/** The scroll of `v` that shows row `index` of `entries` whole, clear of the marks: `v`'s own when it does already. A row
 *  taller than the room between the marks is centered in it. */
export function scrollShowing(entries: readonly MenuEntry[], m: MenuPanelMetrics, v: PanelView, index: number): number {
  const r = menuRowSpans(entries, m)[index];
  if (!r) return v.scroll;
  const mark = scrollMark(v, m);
  const max = maxScroll(v);
  // Scrolled to either end, that end has no mark; anywhere between, both do.
  const top = (s: number) => (s > 0 ? mark : 0);
  const bottom = (s: number) => (s < max ? mark : 0);
  let s = v.scroll;
  if (r.h > v.rect.height - 2 * mark) s = r.y + (r.h - v.rect.height) / 2;
  else if (r.y - s < top(s)) s = r.y - mark;
  else if (r.y + r.h - s > v.rect.height - bottom(s)) s = r.y + r.h - v.rect.height + mark;
  return Math.max(0, Math.min(max, s));
}

/** A chevron in each mark of `v`, pointing the way more rows lie, in `color`. */
export function scrollMarkCommands(v: PanelView, m: MenuPanelMetrics, color: string): DrawCommand[] {
  const cut = cutEdges(v);
  const mark = scrollMark(v, m);
  const cx = v.rect.x + v.rect.width / 2;
  const reach = Math.min(2, mark / 3);
  const chevron = (cy: number, up: boolean): DrawCommand => {
    const d = up ? -reach : reach;
    return {
      kind: 'path', path: pathFromD(`M ${cx - 4} ${cy - d} L ${cx} ${cy + d} L ${cx + 4} ${cy - d}`),
      stroke: { paint: { kind: 'solid', color }, width: 1.5, cap: 'round', join: 'round' },
    };
  };
  const out: DrawCommand[] = [];
  if (cut.top) out.push(chevron(v.rect.y + mark / 2, true));
  if (cut.bottom) out.push(chevron(v.rect.y + v.rect.height - mark / 2, false));
  return out;
}

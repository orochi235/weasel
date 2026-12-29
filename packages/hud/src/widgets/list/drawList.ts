import type { DrawCommand } from '@weasel-js/core/renderer';
import { growRect, roundRectPath, type Rect } from '@weasel-js/geom';
import {
  envPx, exactly, measureRowList, type HeadlessComponent, type ListMode, type RowFace, type RowListFace, type RowListLayout,
} from '@weasel-js/ui-logic';
import { drawCutParts, type CutMarks } from './drawCuts';
import { resolveCurrentColor } from '@weasel-js/theme';
import { hudFace, hudMeasureEnv, startX, type HudFace } from '../../measureEnv';
import { ellipsize } from '../../menu/textWidth';
import type { HudDrawCtx, WidgetBounds } from '../../widget';
import { textCommandFromRuns } from '@weasel-js/core';
import { solidFill } from '@weasel-js/paint';

/** One row of a HUD list. */
export interface HudListRow extends Pick<RowFace, 'id' | 'label'> {
  /** The row the list considers current. In a list that selects, also announced as selected. */
  readonly selected?: boolean;
  /** Present but not in effect, drawn subtle. */
  readonly muted?: boolean;
  /** A color drawn as a square before the label. */
  readonly swatch?: string;
}

/** A HUD list's state: its rows, its cuts and group heads, and where the keyboard and pointer are among them. */
export interface HudListState extends Pick<RowListFace, 'cuts' | 'head'> {
  readonly rows: readonly HudListRow[];
  readonly empty?: string;
  /** Which cut bars the keyboard and pointer are on. Absent, none. */
  readonly cutMarks?: Omit<CutMarks, 'ring'>;
  readonly mode: ListMode;
  /** The row the keyboard is on. */
  readonly active: number | null;
  readonly hover: number | null;
  /** Whether the keyboard's row, or the cut it is on, shows its focus ring: the list holds focus and the keyboard has
   *  been used. */
  readonly ring: boolean;
  /** How far the rows are scrolled up, in px, when they are taller than the bounds. Default 0. Rows are clipped to
   *  the bounds whenever they overflow them, as `ItemList`'s `overflow: auto` clips. */
  readonly scrollTop?: number;
}

/** Where a HUD list draws. */
export interface HudListTarget {
  readonly bounds: WidgetBounds;
  readonly ctx: HudDrawCtx;
  readonly fontFamily?: string;
}

/** The swatch's side; its row's leading slot is this wide. */
export const SWATCH_SIZE = 12;
const RING_WIDTH = 2;

/** The list's measurable content. Only a swatch reserves a leading slot. */
export function hudListFace(state: Pick<HudListState, 'rows' | 'empty' | 'cuts' | 'head'>): RowListFace {
  const rows = state.rows.map(({ id, label, swatch }) => ({
    id, label, ...(swatch ? { leadingWidth: SWATCH_SIZE } : {}),
  }));
  return {
    rows, ...(state.empty !== undefined ? { empty: state.empty } : {}),
    ...(state.cuts ? { cuts: state.cuts } : {}), ...(state.head ? { head: state.head } : {}),
  };
}

/** Whether `r`, list-local, passes a list `width` × `height` scrolled by `scroll`, on either axis. */
const passes = (r: Rect, width: number, height: number, scroll: number): boolean =>
  r.x < 0 || r.x + r.width > width || r.y - scroll < 0 || r.y - scroll + r.height > height;

/** Every rect a list's layout draws in, list-local: each row, each bar with its lines, grip, label, and spinner, each
 *  head, and the empty message's lines. */
function drawnRects(layout: RowListLayout): Rect[] {
  const out: Rect[] = [];
  for (const r of layout.rows) out.push(r.rect);
  for (const c of layout.cuts) {
    out.push(c.rect, ...c.lines);
    if (c.grip) out.push(c.grip);
    if (c.label) out.push(c.label);
    if (c.spinner) out.push(c.spinner);
  }
  for (const h of layout.heads) out.push(h.rect, h.content);
  if (layout.empty) {
    const e = layout.empty;
    out.push({ x: e.x, y: e.y, width: e.width, height: (layout.emptyLines?.length ?? 0) * layout.metrics.lineHeight });
  }
  return out;
}

/** A ring `RING_WIDTH` wide just inside `r`, as `outline: 2px; outline-offset: -2px` draws one. */
function insetRing(r: Rect, radius: number, color: string): DrawCommand {
  const inset = RING_WIDTH / 2;
  return {
    kind: 'path',
    path: roundRectPath(r.x + inset, r.y + inset, r.width - RING_WIDTH, r.height - RING_WIDTH, radius),
    stroke: { paint: { kind: 'solid', color }, width: RING_WIDTH },
  };
}

/**
 * A row list on a HUD, on the contract ui's `ItemList` implements in the DOM: one `measure` from
 * `@weasel-js/ui-logic`, and a `draw` that lays the rows, cut bars, and group heads into `target.bounds` and paints
 * them as `ItemList.module.css` and `CutBar.module.css` style them: the selected row on `--wzl-border`, the hovered on
 * `--wzl-surface-hover`, the keyboard's row or cut ringed. Everything it draws scrolls by `scrollTop` and is clipped to the
 * bounds whenever any of it passes them, on either axis.
 */
export const hudItemList: HeadlessComponent<HudListState, RowListLayout, HudListTarget, DrawCommand[]> = {
  measure: (state, c, env) => measureRowList(hudListFace(state), c, env),
  draw(state, target) {
    const { bounds: b, ctx } = target;
    const t = ctx.tokens;
    const fg = t['--wzl-fg'];
    const subtle = resolveCurrentColor(t['--wzl-fg-subtle'], fg);
    const env = hudMeasureEnv(ctx, target.fontFamily);
    const { layout } = measureRowList(hudListFace(state), exactly(b.width, b.height), env);
    const family = target.fontFamily ?? ctx.defaultFont;
    // Each part in the face the measure fitted it in: rows in `font`, the empty message in `emptyFont`'s italic.
    const rowFace = hudFace(layout.metrics.font, family, layout.direction);
    // ItemList.module.css's `.label`: one line, `text-overflow: ellipsis` at its box's width.
    const text = (face: HudFace, s: string, x: number, y: number, w: number, h: number, color: string): DrawCommand => {
      const shown = ellipsize(s, w, face.font.fontSize, family, face.measure);
      const at = ctx.direction === 'rtl' ? startX({ x, width: w }, face.width(shown), 'rtl') : x;
      return textCommandFromRuns(at, y, [{ text: shown, fill: solidFill(color) }], face.font, undefined, h, 'center');
    };
    const radius = envPx(env, '--wzl-radius-sm', 0);
    const out: DrawCommand[] = [];
    const scroll = state.scrollTop ?? 0;
    const top = b.y - scroll;
    let swatchOverflows = false;
    if (layout.empty) {
      const e = layout.empty;
      const lineHeight = layout.metrics.lineHeight;
      const emptyFace = hudFace(layout.metrics.emptyFont, family, layout.direction);
      (layout.emptyLines ?? []).forEach((line, i) => {
        out.push(text(emptyFace, line, b.x + e.x, top + e.y + i * lineHeight, e.width, lineHeight, subtle));
      });
    }
    layout.rows.forEach((box, i) => {
      const row = state.rows[i]!;
      const r = box.rect;
      const x = b.x + r.x, y = top + r.y;
      if (y + r.height <= b.y || y >= b.y + b.height) return;
      const fill = row.selected ? t['--wzl-border'] : state.hover === i ? t['--wzl-surface-hover'] : undefined;
      if (fill) out.push({ kind: 'path', path: roundRectPath(x, y, r.width, r.height, radius), fill: solidFill(fill) });
      if (row.swatch && box.leading) {
        const { x, y, height } = box.leading;
        const swatch = { x, y: y + (height - SWATCH_SIZE) / 2, width: SWATCH_SIZE, height: SWATCH_SIZE };
        const strokeWidth = 1;
        swatchOverflows ||= passes(growRect(swatch, strokeWidth / 2), b.width, b.height, scroll);
        out.push({
          kind: 'path',
          path: { kind: 'rect', ...swatch, x: b.x + swatch.x, y: top + swatch.y },
          fill: solidFill(row.swatch),
          stroke: { paint: { kind: 'solid', color: t['--wzl-border'] }, width: strokeWidth },
        });
      }
      out.push(text(rowFace, box.labelText, b.x + box.label.x, y, box.label.width, r.height, row.muted ? subtle : fg));
      // ItemList's ring just inside the row, unless the keyboard is on a cut.
      if (state.ring && state.active === i && (state.cutMarks?.focused ?? null) === null) {
        out.push(insetRing({ x, y, width: r.width, height: r.height }, radius, t['--wzl-focus-ring']));
      }
    });
    const marks = state.cutMarks ?? { focused: null, dragging: null, hover: null };
    out.push(...drawCutParts(layout, { ...marks, ring: state.ring }, t, { x: b.x, y: top }, family, radius));
    const overflows = scroll > 0 || swatchOverflows || drawnRects(layout).some((r) => passes(r, b.width, b.height, scroll));
    const drawn: DrawCommand[] = overflows ? [{ kind: 'group', clip: { kind: 'rect', ...b }, children: out }] : out;
    // A focused list with no rows still shows its focus: the same ring around its bounds, which do not scroll.
    if (state.ring && layout.rows.length === 0) drawn.push(insetRing(b, radius, t['--wzl-focus-ring']));
    return drawn;
  },
};

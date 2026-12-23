import type { DrawCommand } from '@weasel-js/core/renderer';
import { pathFromD, textCommandFromRuns } from '@weasel-js/core';
import { menuNumberCanStep, menuNumberText, type MenuColorEntry, type MenuEntry, type MenuNumberEntry } from '@weasel-js/menu';
import type { WidgetBounds } from '../widget';
import { collapseLabelWhitespace, type MenuPanelMetrics } from '@weasel-js/ui-logic';
import { selectionOf, shownEdit, type HudTextEdit } from './textEdit';
import { clusterStops } from './segments';
import { typedLine, type CaretPlace, type TypedLine } from './typedLine';
import { ellipsize, type TextLine } from './textWidth';
import { solidFill } from '@weasel-js/paint';

/** A span across a panel, from its left edge. */
export interface Span { x: number; width: number }

const readsLeft = (m: MenuPanelMetrics): boolean => m.direction === 'rtl';

/** How text at a row's end is aligned in a box spanning the row. */
export const endAlign = (m: MenuPanelMetrics): 'left' | 'right' => (readsLeft(m) ? 'left' : 'right');

/** The edge of a row's value column `trailing` next to the row's label, panel-local. */
export const valueEdge = (trailing: Span | undefined, m: MenuPanelMetrics): number | undefined =>
  (trailing && (readsLeft(m) ? trailing.x + trailing.width : trailing.x));

/** The width of a number row's value cell: two rows, or as wide as the widest text the row shows at its value and
 *  its finite bounds, so stepping moves nothing. */
export function numberCell(e: MenuNumberEntry, m: MenuPanelMetrics, measure: (text: string) => number, locale?: string): number {
  const rows = 2 * m.rowHeight;
  const shown = [e.value, e.min, e.max].filter((v, i) => i === 0 || (v !== undefined && Number.isFinite(v)));
  return Math.max(rows, ...shown.map((v) => measure(menuNumberText(v, e, locale))));
}

/**
 * Where a number row's step chips and value sit, at the row's end: a minus chip, the value in a cell `cell` wide
 * ({@link numberCell}), and a plus chip, in the panel's reading order. `width` is all three.
 */
export function numberChips(
  panelW: number, m: MenuPanelMetrics, cell = 2 * m.rowHeight, s = m.rowHeight,
): { minus: Span; value: Span; plus: Span; width: number } {
  const width = 2 * s + cell;
  const end = panelW - m.padX;
  if (readsLeft(m)) {
    const start = m.padX;
    return { plus: { x: start, width: s }, value: { x: start + s, width: cell }, minus: { x: start + s + cell, width: s }, width };
  }
  return { minus: { x: end - width, width: s }, value: { x: end - s - cell, width: cell }, plus: { x: end - s, width: s }, width };
}

export function numberChipsInColumn(panelW: number, m: MenuPanelMetrics, width: number): ReturnType<typeof numberChips> {
  const chip = Math.min(m.rowHeight, width / 2);
  return numberChips(panelW, m, width - 2 * chip, chip);
}

/** Which way the chip under panel-local `x` steps a number row whose value cell is `cell` wide: 1, -1, or null off
 *  both. */
export function chipAt(panelW: number, m: MenuPanelMetrics, x: number, cell?: number): 1 | -1 | null {
  return chipInSpans(x, numberChips(panelW, m, cell));
}

export function chipInSpans(x: number, { minus, plus }: ReturnType<typeof numberChips>): 1 | -1 | null {
  const inside = (s: Span) => x >= s.x && x < s.x + s.width;
  return inside(plus) ? 1 : inside(minus) ? -1 : null;
}

/** What a color row holds now. */
export type ColorOf = (e: MenuColorEntry) => string | undefined;

/** The color each row opened with. */
export const openedColor: ColorOf = (e) => e.value;

/** The text a color row shows for its color, runs of whitespace as one space. */
export const colorText = (e: MenuColorEntry, colorOf: ColorOf): string => collapseLabelWhitespace(colorOf(e) ?? '—');

/** A value row's trailing column's width, for sizing the panel; undefined for any other row. `measure` gives the
 *  width of a run of the row's text. */
export function valueRowWidth(
  e: MenuEntry, m: MenuPanelMetrics, measure: (text: string) => number, locale?: string, colorOf: ColorOf = openedColor,
): number | undefined {
  if (e.kind === 'number') return numberChips(0, m, numberCell(e, m, measure, locale)).width;
  if (e.kind === 'color') return measure(colorText(e, colorOf));
  // Room to type into, as the DOM menu's 12ch field gives.
  if (e.kind === 'text') return Math.max(measure(e.value ?? '—') + CARET_ROOM, m.font.size * 7);
  return undefined;
}

/** Room left after a text row's value for a caret at its end. */
const CARET_ROOM = 3;

/** The right edge a text row's value is set against in a row of panel width `w` that reads left to right, resting or
 *  typed into; one that reads right to left sets it as far from its left edge. */
const typedRight = (w: number, m: MenuPanelMetrics) => w - m.padX - CARET_ROOM;

const mark = (d: string, color: string): DrawCommand => ({
  kind: 'path', path: pathFromD(d), stroke: { paint: { kind: 'solid', color }, width: 1.5, cap: 'round' },
});

/** The colors and font a value row draws in. */
export interface ValueInk { fg: string; muted: string; border: string; font: { fontFamily: string; fontSize: number } }

/** A number row's chips and value, the value cut short with `…` where it is wider than its cell. A chip with nowhere
 *  to step to is muted, as is all of a disabled row. `lineOf` lays out the text. */
export function numberCommands(
  b: WidgetBounds, r: { y: number; height: number }, e: MenuNumberEntry, value: number | undefined, m: MenuPanelMetrics, ink: ValueInk,
  trailingWidth: number, locale: string | undefined, lineOf: (text: string) => TextLine,
): DrawCommand[] {
  const { minus, value: cell, plus } = numberChipsInColumn(b.width, m, trailingWidth);
  const cy = b.y + r.y + r.height / 2;
  const color = (live: boolean) => (live && !e.disabled ? ink.fg : ink.muted);
  const cx = (s: Span) => b.x + s.x + s.width / 2;
  const arm = Math.min(4, minus.width / 4);
  const low = !menuNumberCanStep(e, value, -1);
  const high = !menuNumberCanStep(e, value, 1);
  const full = menuNumberText(value, e, locale);
  const text = ellipsize(full, cell.width, ink.font.fontSize, ink.font.fontFamily, lineOf);
  return [
    mark(`M ${cx(minus) - arm} ${cy} L ${cx(minus) + arm} ${cy}`, color(!low)),
    textCommandFromRuns(
      b.x + cell.x, b.y + r.y, [{ text, fill: solidFill(color(true)) }],
      { ...ink.font, align: 'center' }, undefined, r.height, 'center', undefined, cell.width,
    ),
    mark(`M ${cx(plus) - arm} ${cy} L ${cx(plus) + arm} ${cy} M ${cx(plus)} ${cy - arm} L ${cx(plus)} ${cy + arm}`, color(!high)),
  ];
}

/** A text row's value at the row's end, set where typing into it sets it, muted while disabled, and clipped, as typing is, to the value column that
 *  ends by the label at panel-local `edge`. */
export function textCommands(
  b: WidgetBounds, r: { y: number; height: number }, value: string | undefined, m: MenuPanelMetrics, ink: ValueInk,
  mode: 'off' | 'live' = 'live', edge?: number,
): DrawCommand[] {
  const runs = [{ text: value ?? '—', fill: solidFill(mode === 'off' ? ink.muted : ink.fg) }];
  const text = readsLeft(m)
    ? textCommandFromRuns(b.x + m.padX + CARET_ROOM, b.y + r.y, runs, ink.font, undefined, r.height, 'center')
    : textCommandFromRuns(
      b.x + m.padX, b.y + r.y, runs, { ...ink.font, align: 'right' }, undefined, r.height, 'center', undefined, typedRight(b.width, m) - m.padX,
    );
  return clippedToColumn(b, r, m, [text], edge);
}

/** `children` clipped to a row's value column, from `edge` to the row's end; unclipped without one. */
function clippedToColumn(
  b: WidgetBounds, r: { y: number; height: number }, m: MenuPanelMetrics, children: DrawCommand[], edge: number | undefined,
): DrawCommand[] {
  if (edge === undefined) return children;
  const [x, width] = readsLeft(m) ? [b.x, edge] : [b.x + edge, b.width - edge];
  return [{ kind: 'group', clip: { kind: 'rect', x, y: b.y + r.y, width, height: r.height }, children }];
}


/** The edge of a text row's value column by its label ({@link valueEdge}), and the caret typed text is scrolled to keep
 *  in it, drawn before the character after it with `onNext`. */
export interface TypedField { edge: number; caret: number; onNext?: boolean }

/** `draft` laid out in a row of panel width `w`: set against the row's end, and with `field`, slid that way just far
 *  enough that the caret stays inside the value column. `lineOf` lays out a run of the row's text. */
function fieldLine(
  draft: string, w: number, m: MenuPanelMetrics, lineOf: (text: string) => TextLine, field?: TypedField,
): TypedLine & { right: number } {
  const laid = lineOf(draft);
  // At the left end, the line's ink starts where it ends at the right one.
  const right = readsLeft(m) ? m.padX + CARET_ROOM - typedLine(draft, 0, laid).inkLeft : typedRight(w, m);
  const line = typedLine(draft, right, laid);
  const rtl = readsLeft(m);
  const min = rtl ? 0 : field?.edge ?? 0;
  const max = Math.max(min, (rtl ? field?.edge ?? w : w) - CARET_ROOM);
  const caret = field ? line.xAt(field.caret, field.onNext) : 0;
  const slide = field ? Math.max(min, Math.min(caret, max)) - caret : 0;
  return slide === 0 ? { ...line, right } : { ...typedLine(draft, right + slide, laid), right: right + slide };
}

/** The place in `draft`, typed into a row of panel width `w`, at the grapheme cluster boundary nearest panel-local
 *  `x`, on the side of it that is nearest where the direction changes there, or undefined when `x` is past the text,
 *  over the row's label. `lineOf` lays out a run of the
 *  row's text; `field` is the row's value column and caret, as {@link typingCommands} draws them. */
export function caretAt(
  draft: string, w: number, m: MenuPanelMetrics, x: number, lineOf: (text: string) => TextLine, field?: TypedField,
): CaretPlace | undefined {
  const line = fieldLine(draft, w, m, lineOf, field);
  if (readsLeft(m) ? x > Math.min(line.right, field?.edge ?? Infinity) + m.padX : x < Math.max(line.left, field?.edge ?? -Infinity) - m.padX) {
    return undefined;
  }
  return line.nearest(x, clusterStops(draft));
}

/** Panel-local x of the caret `edit` draws, after any composition in progress, in a row whose value column has
 *  its edge at panel-local `edge`. */
export function caretX(edit: HudTextEdit, w: number, m: MenuPanelMetrics, lineOf: (text: string) => TextLine, edge?: number): number {
  const shown = shownEdit(edit).edit;
  const onNext = shown.onNext === true;
  return fieldLine(shown.draft, w, m, lineOf, edge === undefined ? undefined : { edge, caret: shown.caret, onNext }).xAt(shown.caret, onNext) + 1;
}

/** A text row being typed into: what is typed at the row's end, the selection behind it in `selection`, an input
 *  method's composition underlined in place of the selection, and a caret where `edit` has it. `lineOf` lays out a
 *  run of the row's text. With `edge`, the panel-local edge of the row's value column by its label, the text scrolls
 *  to keep the caret in that column and is clipped to it. */
export function typingCommands(
  b: WidgetBounds, r: { y: number; height: number }, edit: HudTextEdit, m: MenuPanelMetrics, ink: ValueInk, selection: string,
  lineOf: (text: string) => TextLine, edge?: number,
): DrawCommand[] {
  const { edit: shown, preedit } = shownEdit(edit);
  const onNext = shown.onNext === true;
  const line = fieldLine(shown.draft, b.width, m, lineOf, edge === undefined ? undefined : { edge, caret: shown.caret, onNext });

  // Room after the last character, so a caret at the end clears it.
  const right = b.x + line.right;
  const half = ink.font.fontSize * 0.6;
  const cy = b.y + r.y + r.height / 2;
  const out: DrawCommand[] = [];
  const [from, to] = selectionOf(shown);
  for (const [x0, x1] of from === to ? [] : line.spans(from, to)) {
    out.push({
      kind: 'path', path: { kind: 'rect', x: b.x + x0, y: cy - half, width: x1 - x0, height: half * 2 },
      fill: solidFill(selection),
    });
  }
  // Aligned by its right end whichever way the row reads, as `line` is, in a box no narrower than the text.
  const box = readsLeft(m) ? lineOf(shown.draft).width + m.padX : right - b.x - m.padX;
  out.push(textCommandFromRuns(
    right - box, b.y + r.y, [{ text: shown.draft, fill: solidFill(ink.fg) }],
    { ...ink.font, align: 'right' }, undefined, r.height, 'center', undefined, box,
  ));
  for (const [x0, x1] of preedit ? line.spans(preedit[0], preedit[1]) : []) {
    out.push(mark(`M ${b.x + x0} ${cy + half} L ${b.x + x1} ${cy + half}`, ink.fg));
  }
  const x = b.x + line.xAt(shown.caret, onNext) + 1;
  out.push(mark(`M ${x} ${cy - half} L ${x} ${cy + half}`, ink.fg));
  return clippedToColumn(b, r, m, out, edge);
}

/** A swatch of `color` in a row's icon column, outlined in `edge`; `width` 2 marks the color a picker holds. */
export function swatchCommand(
  b: WidgetBounds, r: { y: number; height: number }, color: string, m: MenuPanelMetrics, edge: string, width = 1,
): DrawCommand {
  const size = 12;
  const icon = readsLeft(m) ? b.width - m.padX - m.iconSize : m.padX;
  const x = b.x + icon + (m.iconSize - size) / 2;
  const y = b.y + r.y + (r.height - size) / 2;
  return {
    kind: 'path', path: { kind: 'rect', x, y, width: size, height: size },
    fill: solidFill(color), stroke: { paint: { kind: 'solid', color: edge }, width },
  };
}

/** The swatch a color row holding `color` draws in its icon column, and its hex, `text`, at the row's end. */
export function colorCommands(
  b: WidgetBounds, r: { y: number; height: number }, color: string | undefined, m: MenuPanelMetrics, ink: ValueInk,
  trailing: Span, text: string,
): DrawCommand[] {
  const out: DrawCommand[] = color === undefined ? [] : [swatchCommand(b, r, color, m, ink.border)];
  out.push(textCommandFromRuns(
    b.x + trailing.x, b.y + r.y, [{ text, fill: solidFill(ink.muted) }],
    { ...ink.font, align: endAlign(m) }, undefined, r.height, 'center', undefined, trailing.width,
  ));
  return out;
}

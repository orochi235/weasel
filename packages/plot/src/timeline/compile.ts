/** A timeline compiled to its marks: periods in columns, each section a colored header over its run. */
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { pointMark, spanMark } from '../marks/boxes';
import { ruleMark } from '../marks/paths';
import { boldFont, fittedFont, textMark } from '../marks/text';
import type { PlotMark } from '../marks/types';
import { scaledText, type PlotMeasure } from '../measure';
import { seriesColor, type PlotTheme } from '../theme';
import { timelineLength } from './edit';
import type { TimelineData } from './types';
import { appendMarks } from '../marks/append';

/** Where a timeline's columns landed: one per period, counted flat across sections. */
export interface TimelineLayout {
  /** Each period's column center along x. */
  slots: readonly number[];
  columnWidth: number;
}

const BOX_PAD = 6;
const insetFor = (width: number) => Math.min(4, width / 4);
const GAP = 8;
const LINE_GAP = 14;
const EVENT_GAP = 6;

function verticalLayout(data: TimelineData, top: number, height: number, font: PlotTheme['font'], measure: PlotMeasure) {
  const named = data.sections.some((s) => s.name !== undefined && s.periods.length > 0);
  let rows = 0;
  let textHeight = measure('Mg', font).height;
  const include = (text: string, bold = false) => {
    textHeight = Math.max(textHeight, measure(text, bold ? boldFont(font) : font).height);
  };
  for (const section of data.sections) {
    if (section.periods.length === 0) continue;
    if (section.name !== undefined) include(section.name, true);
    for (const period of section.periods) {
      rows = Math.max(rows, period.events.length);
      include(period.label, true);
      for (const event of period.events) include(event);
    }
  }
  const naturalBox = textHeight + 2 * BOX_PAD;
  const naturalHeight = (named ? naturalBox + GAP : 0) + naturalBox + 2 * LINE_GAP
    + rows * naturalBox + Math.max(0, rows - 1) * EVENT_GAP;
  const bottom = Math.max(top, height - PAD);
  const scale = Math.min(1, (bottom - top) / naturalHeight);
  const boxHeight = naturalBox * scale;
  const periodTop = top + (named ? boxHeight + GAP * scale : 0);
  const lineY = periodTop + boxHeight + LINE_GAP * scale;
  return {
    bottom, boxHeight, periodTop, lineY, eventTop: lineY + LINE_GAP * scale,
    eventStep: boxHeight + EVENT_GAP * scale, scale,
    ...scaledText(font, measure, scale),
  };
}

/** Lays out a timeline in a box of `size`: its title, section headers, period boxes, the line across, and events. Text
 *  too wide for its box is set smaller until it fits, on top of the shrink a short chart takes. */
export function compileTimeline(
  data: TimelineData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; layout: TimelineLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const n = timelineLength(data);
  const contentWidth = Math.max(1, size.width - 2 * PAD);
  const columnWidth = contentWidth / Math.max(1, n);
  const inset = insetFor(columnWidth);
  const width = columnWidth - 2 * inset;
  const slots = Array.from({ length: n }, (_, i) => PAD + columnWidth * (i + 0.5));
  const rows = verticalLayout(data, top, size.height, theme.font, measure);
  const { boxHeight, periodTop, lineY, bottom, eventTop, eventStep } = rows;
  const text = { color: theme.text, measure: rows.measure };
  /** The text style for `label` in a box `width` wide: the rows' own font, shrunk further until it fits inside the box's
   *  inset, written whole. */
  const fitted = (label: string, width: number, bold = false) =>
    ({ ...text, font: fittedFont(label, Math.max(0, width - 2 * insetFor(width)), rows.font, rows.measure, bold) });
  const boxes: PlotMark[] = [];
  const texts: PlotMark[] = [];
  let p = 0;
  data.sections.forEach((section, s) => {
    const color = seriesColor(theme, s);
    const first = p;
    for (const period of section.periods) {
      const x = PAD + columnWidth * p + inset;
      boxes.push(spanMark({ key: `period:${p}:box`, x0: x, x1: x + width, y: periodTop, height: boxHeight, color, datum: { period: p } }));
      texts.push(textMark({ key: `period:${p}:label`, text: period.label, x: slots[p]!, y: periodTop + boxHeight / 2, ...fitted(period.label, width, true), bold: true, datum: { edit: 'period', period: p } }));
      boxes.push(ruleMark({ key: `period:${p}:stem`, from: { x: slots[p]!, y: lineY }, to: { x: slots[p]!, y: eventTop }, color, width: rows.scale, dash: [3, 3] }));
      let y = eventTop;
      period.events.forEach((event, e) => {
        boxes.push(spanMark({ key: `event:${p}:${e}:box`, x0: x, x1: x + width, y, height: boxHeight, color, opacity: 0.35, datum: { period: p, event: e } }));
        texts.push(textMark({ key: `event:${p}:${e}:label`, text: event, x: slots[p]!, y: y + boxHeight / 2, ...fitted(event, width), datum: { edit: 'event', period: p, event: e } }));
        y += eventStep;
      });
      p++;
    }
    if (section.name === undefined || p === first) return;
    const x0 = PAD + columnWidth * first;
    const x1 = PAD + columnWidth * p;
    marks.push(spanMark({ key: `section:${s}:band`, x0, x1, y: top, height: bottom - top, color, opacity: 0.12, datum: { section: s } }));
    const headerInset = insetFor(x1 - x0);
    boxes.push(spanMark({ key: `section:${s}:header`, x0: x0 + headerInset, x1: x1 - headerInset, y: top, height: boxHeight, color, datum: { section: s } }));
    const header = fitted(section.name, x1 - x0 - 2 * headerInset, true);
    texts.push(textMark({ key: `section:${s}:label`, text: section.name, x: (x0 + x1) / 2, y: top + boxHeight / 2, ...header, bold: true, datum: { edit: 'section', section: s } }));
  });
  if (n > 0) marks.push(ruleMark({ key: 'line', from: { x: PAD, y: lineY }, to: { x: PAD + contentWidth, y: lineY }, color: theme.axis, width: 2 * rows.scale }));
  appendMarks(marks, boxes);
  slots.forEach((x, i) => marks.push(pointMark({ key: `period:${i}:dot`, x, y: lineY, radius: Math.min(4 * rows.scale, width / 2), color: theme.axis, datum: { period: i } })));
  appendMarks(marks, texts);
  return { marks, layout: { slots, columnWidth } };
}

/** The period slot nearest `x`; `-1` when there are none. */
export function timelineSlotAt(layout: TimelineLayout, x: number): number {
  let best = -1;
  layout.slots.forEach((slot, i) => {
    if (best < 0 || Math.abs(slot - x) < Math.abs(layout.slots[best]! - x)) best = i;
  });
  return best;
}

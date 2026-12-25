/** A gantt compiled to its marks: a row per task under its section, each task a span on a time axis. */
import type { PlotHold } from '../hold';
import { maxOf, type Rect } from '@weasel-js/geom';
import { axisMarks, axisRoom } from '../axes';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { appendMarks } from '../marks/append';
import { spanMark } from '../marks/boxes';
import { areaMark, ruleMark } from '../marks/paths';
import { boldFont, fittedFont, textMark } from '../marks/text';
import type { PlotMark } from '../marks/types';
import type { PlotMeasure } from '../measure';
import type { TimeScale } from '@weasel-js/scale';
import { seriesColor, type PlotTheme } from '../theme';
import { fitGanttAxis, ganttTimeScale } from './axis';
import { ganttSnapFor } from './dates';
import { dateFormatOf, scheduleGantt, type GanttSchedule } from './schedule';
import { todayStroke } from './todayMarker';
import type { GanttData, GanttTag } from './types';

/** Where a gantt's parts landed: the plot area, its time scale, and every task's resolved span. */
export interface GanttLayout {
  /** The area the rows are drawn in, right of the section names and above the axis. */
  plot: Rect;
  time: TimeScale;
  schedule: GanttSchedule;
  /** What a drag snaps to, in milliseconds: the unit the time axis's ticks step in, never finer than the finest field
   *  the `dateFormat` writes. One of 30 days or more stands for whole months on the calendar, a year being 12. */
  snap: number;
}

const ROW_MAX = 32;
const BAR = 0.7;
const GAP = 8;
const LABEL_GAP = 4;

/** The fill a task's tags give it: critical in the fourth series color (faded when also done), done in the axis
 *  color, active in the second series color, else the first. */
export function ganttTaskFill(tags: readonly GanttTag[] | undefined, theme: PlotTheme): { color: string; opacity?: number } {
  const done = tags?.includes('done') ?? false;
  if (tags?.includes('crit')) return { color: seriesColor(theme, 3), ...(done ? { opacity: 0.5 } : {}) };
  if (done) return { color: theme.axis };
  if (tags?.includes('active')) return { color: seriesColor(theme, 1) };
  return { color: seriesColor(theme, 0) };
}

/** Lays out a gantt in a box of `size`: its title, section bands and names, task spans and names, axis, and today;
 *  its time axis over `hold`'s domain where given, else over the schedule's. */
export function compileGantt(
  data: GanttData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure, hold?: PlotHold,
): { marks: PlotMark[]; layout: GanttLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const schedule = scheduleGantt(data);
  const domain: readonly [number, number] = hold?.domain ?? schedule.domain;
  // Only a section with rows draws its name.
  const names = data.sections.filter((s) => s.tasks.length > 0).map((s) => s.name ?? '');
  // The section names take at most half the width, so the timeline keeps the rest; a wider name runs over its rows.
  const headings = names.some((n) => n !== '') ? maxOf(names, (n) => measure(n, boldFont(theme.font)).width) + 2 * GAP : 0;
  const sectionWidth = Math.min(headings, Math.max(0, (size.width - 2 * PAD) / 2));
  const bounds = { from: PAD + sectionWidth, to: size.width - PAD, min: PAD, max: size.width - PAD };
  const { left, right, axis: axisScale, labeled, tickUnit } = fitGanttAxis(domain, data.axisFormat, bounds, theme, measure);
  const axis = { theme, measure, side: 'bottom' as const, labeled };
  const room = axisRoom({ ...axis, scale: axisScale, at: 0 });
  const rows = data.sections.reduce((n, s) => n + s.tasks.length, 0);
  const avail = Math.max(1, size.height - PAD - room - top);
  const rowHeight = rows === 0 ? 0 : Math.min(ROW_MAX, avail / rows);
  const bottom = top + (rows === 0 ? avail : rowHeight * rows);
  const time = ganttTimeScale(domain, [left, right], data.axisFormat);
  const layout: GanttLayout = {
    plot: { x: left, y: top, width: right - left, height: bottom - top },
    time, schedule, snap: ganttSnapFor(dateFormatOf(data), tickUnit),
  };
  let row = 0;
  data.sections.forEach((section, s) => {
    const y = top + row * rowHeight;
    const height = section.tasks.length * rowHeight;
    row += section.tasks.length;
    if (height === 0) return;
    marks.push(spanMark({ key: `section:${s}:band`, x0: PAD, x1: right, y, height, color: theme.grid, opacity: s % 2 === 0 ? 0.45 : 0.2, datum: { section: s } }));
    if (section.name) {
      marks.push(textMark({
        key: `section:${s}:label`, text: section.name, x: PAD + GAP, y: y + height / 2, anchor: 'start', font: theme.font, color: theme.text,
        measure, bold: true, datum: { edit: 'section', section: s },
      }));
    }
  });
  appendMarks(marks, axisMarks({ ...axis, key: 'axis:time', scale: axisScale, at: bottom, gridTo: top }));
  const today = Date.now();
  const [d0, d1] = domain;
  if (data.todayMarker?.trim() !== 'off' && today >= d0 && today <= d1) {
    const x = time.position(today);
    marks.push(ruleMark({ key: 'today', from: { x, y: top }, to: { x, y: bottom }, ...todayStroke(data.todayMarker, theme) }));
  }
  appendMarks(marks, taskMarks(data, layout, rowHeight, theme, measure));
  return { marks, layout };
}

/** Every task's span (a diamond for a milestone) and its name: inside the bar where it fits, else beside it. */
function taskMarks(data: GanttData, layout: GanttLayout, rowHeight: number, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const { time, plot } = layout;
  const barHeight = rowHeight * BAR;
  const marks: PlotMark[] = [];
  const labels: PlotMark[] = [];
  let row = 0;
  data.sections.forEach((section, s) => section.tasks.forEach((task, t) => {
    const span = layout.schedule.spans[s]![t]!;
    const cy = plot.y + (row++ + 0.5) * rowHeight;
    const fill = ganttTaskFill(task.tags, theme);
    const datum = { section: s, task: t };
    const key = `task:${s}:${t}`;
    let x0 = time.position(span.start);
    let x1 = time.position(span.end);
    if (task.tags?.includes('milestone')) {
      const r = barHeight / 2;
      const points = [{ x: x0 - r, y: cy }, { x: x0, y: cy - r }, { x: x0 + r, y: cy }, { x: x0, y: cy + r }];
      marks.push(areaMark({ key, top: points, bottom: [], color: fill.color, opacity: fill.opacity ?? 1, datum }));
      [x0, x1] = [x0 - r, x0 + r];
    } else {
      marks.push(spanMark({ key, x0, x1, y: cy - barHeight / 2, height: barHeight, ...fill, datum }));
    }
    // A name wider than the whole timeline is set smaller until it fits, and written whole.
    const font = fittedFont(task.name, plot.width, theme.font, measure);
    const { x, anchor } = labelPlace(measure(task.name, font).width, x0, x1, !task.tags?.includes('milestone'), plot);
    labels.push(textMark({
      key: `${key}:label`, text: task.name, x, y: cy, anchor, font, color: theme.text, measure,
      datum: { edit: 'task', section: s, task: t },
    }));
  }));
  return [...marks, ...labels];
}

/** Where a task's name of `width` stands by its bar from `x0` to `x1`: inside it where it fits, else right of it, else
 *  left of it, and failing all three as near right of it as keeps it inside the plot, over the bar; one no wider than
 *  the plot stays inside it. */
function labelPlace(
  width: number, x0: number, x1: number, bar: boolean, plot: Rect,
): { x: number; anchor: 'start' | 'middle' | 'end' } {
  const [from, to] = [plot.x, plot.x + plot.width];
  if (bar && width + 2 * LABEL_GAP <= x1 - x0) return { x: (x0 + x1) / 2, anchor: 'middle' };
  if (x1 + LABEL_GAP + width <= to) return { x: x1 + LABEL_GAP, anchor: 'start' };
  if (x0 - LABEL_GAP - width >= from) return { x: x0 - LABEL_GAP, anchor: 'end' };
  return { x: Math.max(from, to - width), anchor: 'start' };
}

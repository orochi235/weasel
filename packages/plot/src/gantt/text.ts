/** A task's start and end as written in Mermaid: `after a b`, `until a b`, a duration (`3d`, `1.5h`), or a date. */
import { GANTT_DATE_FORMAT, parseGanttDate } from './dates';
import { plainDecimal } from './decimal';
import type { GanttEnd, GanttStart, GanttUnit } from './types';

const DURATION = /^(\d+(?:\.\d+)?|\.\d+)(ms|[smhdwMy])$/;
const ids = (text: string): string[] => text.trim().split(/\s+/);

/** `start` as written: `after a b`, a date, or `''` for one that follows the task before it. */
export const formatGanttStart = (start: GanttStart): string =>
  (start.kind === 'date' ? start.date : start.kind === 'after' ? `after ${start.ids.join(' ')}` : '');

/** Text read as a start: `after a b` as its ids, `''` as following the task before, anything else as a date. */
export function parseGanttStart(text: string): GanttStart {
  const t = text.trim();
  if (t === '') return { kind: 'previous' };
  const after = /^after\s+(.+)$/.exec(t);
  return after !== null ? { kind: 'after', ids: ids(after[1]!) } : { kind: 'date', date: t };
}

/** `end` as written: `until a b`, a duration, or a date. A duration whose plain text reads as a date in Day.js `format`
 *  (the chart's `dateFormat`), as `2027d` does in `YYYY[d]`, is spelled so it does not (`2027.0d`), since
 *  {@link parseGanttEnd} reads a date first. A format that reads every spelling of it as a date (`X[d]`) keeps the plain
 *  text, which reads back as a date. */
export function formatGanttEnd(end: GanttEnd, format = GANTT_DATE_FORMAT): string {
  if (end.kind === 'date') return end.date;
  if (end.kind === 'until') return `until ${end.ids.join(' ')}`;
  const amount = plainDecimal(end.amount);
  const plain = `${amount}${end.unit}`;
  if (parseGanttDate(plain, format) === null) return plain;
  const spellings = [`${amount}${amount.includes('.') ? '0' : '.0'}${end.unit}`, `0${plain}`];
  return spellings.find((text) => {
    const back = parseGanttEnd(text, format);
    return back.kind === 'duration' && back.amount === end.amount && back.unit === end.unit;
  }) ?? plain;
}

/** Text read as an end: `until a b` as its ids, text that reads in Day.js `format` (the chart's `dateFormat`) as a
 *  date, a duration as its amount and unit, and anything else as a date, a duration whose amount is too large for a
 *  number included. */
export function parseGanttEnd(text: string, format = GANTT_DATE_FORMAT): GanttEnd {
  const t = text.trim();
  const until = /^until\s+(.+)$/.exec(t);
  if (until !== null) return { kind: 'until', ids: ids(until[1]!) };
  if (parseGanttDate(t, format) !== null) return { kind: 'date', date: t };
  const d = DURATION.exec(t);
  const amount = Number(d?.[1]);
  return d !== null && Number.isFinite(amount) ? { kind: 'duration', amount, unit: d[2] as GanttUnit } : { kind: 'date', date: t };
}

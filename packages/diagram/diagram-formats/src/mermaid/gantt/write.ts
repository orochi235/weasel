/** A plot page holding a gantt as Mermaid `gantt` text. */
import {
  GANTT_DATE_FORMAT, formatGanttEnd, formatGanttStart, parseGanttDate, parseGanttEnd, setGanttDateFormat, setGanttTaskId,
  type GanttData, type GanttTask,
} from '@weasel-js/plot';
import type { ExportResult, PlotPage } from '../../document';
import { freshId, type Warnings } from '@weasel-js/registry';
import { trimmedLine } from '../../graphRead';
import { lineOpening, spelledLine } from '../common/text';
import { TAGS } from './parse';
import { plotToWrite } from '../plotCoverage';

/** Words that open a gantt statement other than a task. */
const STATEMENTS = ['title', 'dateFormat', 'axisFormat', 'excludes', 'todayMarker', 'section', 'click', 'call'];

const DROPPED_ID = 'Mermaid gives no id to a first task, or one after a task with none, unless it has a start of its own; those ids were dropped.';

/** What ends a task item, or its line, in Mermaid's task grammar, which has no escape for any of them. */
const ITEM_BREAK = /[,#;\r\n]/;

/**
 * `data` in a date format Mermaid can write it in. The task grammar divides items at commas and ends a line at `#`, `;`
 * and a line break, and reads an end as a date in the format before a duration, so a format whose dates hold one of
 * those, or that reads a written duration as a date, cannot be written as is. Such a chart is written in `YYYY-MM-DD`
 * where every date is a whole day, else to the millisecond, or in `x` where a year falls outside 0 to 9999: every
 * instant and duration is kept, not the format's spelling. A date that does not read stays as written, those
 * characters made spaces. `warnings` hears of each; a format Mermaid can write is left alone.
 */
function writableFormat(data: GanttData, warnings: Warnings): GanttData {
  const format = data.dateFormat?.trim() || GANTT_DATE_FORMAT;
  const tasks = data.sections.flatMap((s) => s.tasks);
  const dates = [
    ...tasks.flatMap((t) => [...(t.start.kind === 'date' ? [t.start.date] : []), ...(t.end.kind === 'date' ? [t.end.date] : [])]),
    ...(data.excludes ?? []),
  ];
  const read = dates.flatMap((date) => {
    const t = parseGanttDate(date, format);
    return t === null ? [] : [{ date, t }];
  });
  const lossy = read.some(({ date }) => ITEM_BREAK.test(date))
    || tasks.some((t) => t.end.kind === 'duration' && parseGanttEnd(formatGanttEnd(t.end, format), format).kind !== 'duration');
  if (!lossy) return data;
  const years = read.map(({ t }) => new Date(t).getUTCFullYear());
  const to = years.some((y) => y < 0 || y > 9999) ? 'x'
    : read.every(({ t }) => t % 86_400_000 === 0) ? 'YYYY-MM-DD' : 'YYYY-MM-DD[T]HH:mm:ss.SSS';
  warnings.add(`Mermaid's task lines cannot hold this chart's dates or durations in its date format; they were written in ${to}.`);
  const next = setGanttDateFormat(data, to);
  let spaced = false;
  const plain = (date: string) => {
    if (parseGanttDate(date, to) !== null || !ITEM_BREAK.test(date)) return date;
    spaced = true;
    return date.replace(/[,#;\r\n]/g, ' ');
  };
  const sections = next.sections.map((sec) => ({ ...sec, tasks: sec.tasks.map((t) => ({
    ...t,
    start: t.start.kind === 'date' ? { kind: 'date' as const, date: plain(t.start.date) } : t.start,
    end: t.end.kind === 'date' ? { kind: 'date' as const, date: plain(t.end.date) } : t.end,
  })) }));
  if (spaced) warnings.add('Dates that do not read in the date format had commas, `#`, `;`, and line breaks written as spaces.');
  return { ...next, sections };
}

/** Whether `next` leaves one of a task's `after` and `until` lists shorter yet naming a task, and whether it empties one. */
function refChanges(prev: GanttTask, next: GanttTask): { shrunk: boolean; emptied: boolean } {
  const pairs: [readonly string[] | undefined, readonly string[] | undefined][] = [
    [prev.start.kind === 'after' ? prev.start.ids : undefined, next.start.kind === 'after' ? next.start.ids : undefined],
    [prev.end.kind === 'until' ? prev.end.ids : undefined, next.end.kind === 'until' ? next.end.ids : undefined],
  ];
  return {
    shrunk: pairs.some(([a, b]) => a !== undefined && b !== undefined && b.length < a.length),
    emptied: pairs.some(([a, b]) => a !== undefined && b === undefined),
  };
}

/**
 * `data` less the ids Mermaid cannot write. It names no task that starts where the one before it ends, so such a task
 * is written `after` the task before's id, and cannot keep its own when that task has none. A dropped id leaves every
 * `after` and `until` naming it; one it leaves naming nothing follows the task before it, or lasts a day, which may
 * drop that task's own id in turn. Ids are unique here (`settledIds`), so a drop never hands a reference to another.
 */
function writableIds(data: GanttData, warnings: Warnings): GanttData {
  for (;;) {
    let before: GanttTask | undefined;
    let drop: [number, number, string] | undefined;
    for (const [s, section] of data.sections.entries()) {
      for (const [t, task] of section.tasks.entries()) {
        if (drop === undefined && task.id !== undefined && task.start.kind === 'previous' && before?.id === undefined) drop = [s, t, task.id];
        before = task;
      }
    }
    if (drop === undefined) return data;
    warnings.add(DROPPED_ID);
    const next = setGanttTaskId(data, drop[0], drop[1], undefined);
    data.sections.forEach((section, s) => section.tasks.forEach((task, t) => {
      const { shrunk, emptied } = refChanges(task, next.sections[s]!.tasks[t]!);
      if (emptied) warnings.add('Tasks starting after or ending at only tasks whose ids were dropped follow the task before them, or last a day.');
      if (shrunk) warnings.add('Tasks whose ids were dropped were left out of the dependencies naming them; the other tasks named were kept.');
    }));
    data = next;
  }
}

/** A task's items after the colon, a task starting where the one before it ends written `after` that one's id, a
 *  duration spelled so it does not read as a date in `format`. */
function taskItems(task: GanttTask, before: GanttTask | undefined, format: string | undefined): string[] {
  const items: string[] = [...(task.tags ?? [])];
  const end = formatGanttEnd(task.end, format);
  if (task.start.kind !== 'previous') return [...items, ...(task.id !== undefined ? [task.id] : []), formatGanttStart(task.start), end];
  if (task.id === undefined) return [...items, end];
  return [...items, task.id, `after ${before!.id!}`, end];
}

/** Whether the reader reads `id` back as itself: no tag word, comma, space, `#` or `;`. */
const plainId = (id: string) => id !== '' && !/[\s,#;]/.test(id) && !TAGS.has(id);

/**
 * `data` with every task id, and every id an `after` or `until` names, spelled so the reader takes it back as naming
 * the same task. Every plain id is reserved, a reference's as much as a task's, so a new spelling never names a task a
 * reference did not. An id the reader would not read back becomes the first free `id_n`, each run of commas, spaces,
 * `#` and `;` written `_`; a reference to it, or one no task holds, follows. Where several tasks hold one id, the
 * schedule reads it as the first, so the first keeps its spelling and each later one gets one of its own. `warnings`
 * hears of each.
 */
function settledIds(data: GanttData, warnings: Warnings): GanttData {
  const tasks = data.sections.flatMap((s) => s.tasks);
  const refs = tasks.flatMap((t) => [...(t.start.kind === 'after' ? t.start.ids : []), ...(t.end.kind === 'until' ? t.end.ids : [])]);
  const taken = new Set([...tasks.flatMap((t) => (t.id !== undefined ? [t.id] : [])), ...refs].filter(plainId));
  const fresh = (id: string) => {
    const base = id.replace(/[\s,#;]+/g, '_') || 'task';
    const pick = !TAGS.has(base) && !taken.has(base) ? base : freshId(base, taken, { sep: '_' });
    taken.add(pick);
    return pick;
  };
  const spelled = new Map<string, string>();
  const spell = (id: string) => {
    let s = spelled.get(id);
    if (s === undefined) {
      s = plainId(id) ? id : fresh(id);
      if (s !== id) {
        warnings.add(TAGS.has(id)
          ? 'Mermaid reads a task id that is a tag word as a tag; those ids were renamed.'
          : 'Mermaid task ids hold no commas, spaces, `#`, or `;`; those ids were renamed.');
      }
      spelled.set(id, s);
    }
    return s;
  };
  const held = new Set<string>();
  const idOf = (id: string) => {
    if (!held.has(id)) {
      held.add(id);
      return spell(id);
    }
    warnings.add('Mermaid follows the first of the tasks sharing an id; the later ones were given ids of their own.');
    return fresh(id);
  };
  const task = (t: GanttTask): GanttTask => ({
    ...t,
    ...(t.id !== undefined ? { id: idOf(t.id) } : {}),
    start: t.start.kind === 'after' ? { kind: 'after', ids: t.start.ids.map(spell) } : t.start,
    end: t.end.kind === 'until' ? { kind: 'until', ids: t.end.ids.map(spell) } : t.end,
  });
  return { ...data, sections: data.sections.map((s) => ({ ...s, tasks: s.tasks.map(task) })) };
}

function settingLines(data: GanttData, text: (s: string) => string, warnings: Warnings): string[] {
  const lines: string[] = [];
  if (data.title !== undefined && trimmedLine(data.title) !== '') lines.push(`  title ${text(data.title)}`);
  if (data.dateFormat !== undefined) lines.push(`  dateFormat ${data.dateFormat}`);
  if (data.axisFormat !== undefined) lines.push(`  axisFormat ${data.axisFormat}`);
  const days = (data.excludes ?? []).map((day) => day.trim()).filter((day) => day !== '');
  const excludes = days.filter((day) => !/[\s,]/.test(day));
  if (excludes.length < days.length) warnings.add('Mermaid divides excluded days at spaces and commas; days written with one were dropped.');
  if (excludes.length > 0) lines.push(`  excludes ${excludes.join(', ')}`);
  if (data.todayMarker !== undefined) lines.push(`  todayMarker ${data.todayMarker}`);
  return lines;
}

/** Writes `page`'s gantt as Mermaid. Throws on a page holding another kind of chart. */
export function writeMermaidGantt(page: PlotPage): ExportResult {
  const { data: given, warnings } = plotToWrite(page, 'gantt', 'a gantt');
  const data = writableIds(settledIds(writableFormat(given, warnings), warnings), warnings);
  const text = (s: string) => spelledLine(s, 'gantt', (m) => warnings.add(m));
  const lines = ['gantt', ...settingLines(data, text, warnings)];
  let before: GanttTask | undefined;
  let named = false;
  data.sections.forEach((section, i) => {
    if (section.name !== undefined && trimmedLine(section.name) !== '') {
      lines.push(`  section ${text(section.name)}`);
      named = true;
    } else if (i > 0) {
      warnings.add('Mermaid holds no unnamed section after the first; its tasks were written into the section before it.');
    }
    for (const task of section.tasks) {
      const items = ` :${taskItems(task, before, data.dateFormat?.trim() || undefined).join(', ')}`;
      lines.push(`${named ? '    ' : '  '}${lineOpening(text(task.name), STATEMENTS, items)}${items}`);
      before = task;
    }
  });
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}

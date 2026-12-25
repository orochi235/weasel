/** A plot page holding a gantt as Mermaid `gantt` text. */
import { formatGanttEnd, formatGanttStart, setGanttTaskId, type GanttData, type GanttTask } from '@weasel-js/plot';
import type { ExportResult, PlotPage } from '../../document';
import { freshId, type Warnings } from '@weasel-js/registry';
import { trimmedLine } from '../../graphRead';
import { lineOpening, spelledLine } from '../common/text';
import { TAGS } from './parse';
import { plotToWrite } from '../plotCoverage';

/** Words that open a gantt statement other than a task. */
const STATEMENTS = ['title', 'dateFormat', 'axisFormat', 'excludes', 'todayMarker', 'section', 'click', 'call'];

const DROPPED_ID = 'Mermaid gives no id to a first task, or one after a task with none, unless it has a start of its own; those ids were dropped.';

/**
 * `data` less the ids Mermaid cannot write. It names no task that starts where the one before it ends, so such a task
 * is written `after` the task before's id, and cannot keep its own when that task has none. A task starting after or
 * ending at a dropped id follows the task before it, or lasts a day, which may drop its own id in turn.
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
    const id = drop[2];
    warnings.add(DROPPED_ID);
    const named = data.sections.some((sec) => sec.tasks.some((t) =>
      (t.start.kind === 'after' && t.start.ids.includes(id)) || (t.end.kind === 'until' && t.end.ids.includes(id))));
    if (named) warnings.add('Tasks starting after or ending at a task whose id was dropped follow the task before them, or last a day.');
    data = setGanttTaskId(data, drop[0], drop[1], undefined);
  }
}

/** A task's items after the colon, a task starting where the one before it ends written `after` that one's id, a
 *  duration spelled so it does not read as a date in `format`. */
function taskItems(task: GanttTask, before: GanttTask | undefined, ids: ReadonlyMap<string, string>, format: string | undefined): string[] {
  const items: string[] = [...(task.tags ?? [])];
  const idOf = (id: string) => ids.get(id) ?? id;
  const start = task.start.kind === 'after' ? { ...task.start, ids: task.start.ids.map(idOf) } : task.start;
  const end = formatGanttEnd(task.end.kind === 'until' ? { ...task.end, ids: task.end.ids.map(idOf) } : task.end, format);
  if (start.kind !== 'previous') return [...items, ...(task.id !== undefined ? [idOf(task.id)] : []), formatGanttStart(start), end];
  if (task.id === undefined) return [...items, end];
  return [...items, idOf(task.id), `after ${idOf(before!.id!)}`, end];
}

/** Each task id the reader would not read back as itself, as the first free `id_n`: one that is a tag word, and one
 *  holding a comma, a space, a `#` or a `;`, each run of those written as `_`. `warnings` hears when there is one. */
function taskIds(data: GanttData, warnings: Warnings): Map<string, string> {
  const ids = new Set(data.sections.flatMap((s) => s.tasks.flatMap((t) => (t.id !== undefined ? [t.id] : []))));
  const plain = (id: string) => id !== '' && !/[\s,#;]/.test(id) && !TAGS.has(id);
  const taken = new Set([...ids].filter(plain));
  const out = new Map<string, string>();
  for (const id of ids) {
    if (plain(id)) continue;
    const base = id.replace(/[\s,#;]+/g, '_') || 'task';
    const pick = !TAGS.has(base) && !taken.has(base) ? base : freshId(base, taken, { sep: '_' });
    taken.add(pick);
    out.set(id, pick);
    warnings.add(TAGS.has(id)
      ? 'Mermaid reads a task id that is a tag word as a tag; those ids were renamed.'
      : 'Mermaid task ids hold no commas, spaces, `#`, or `;`; those ids were renamed.');
  }
  return out;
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
  const data = writableIds(given, warnings);
  const text = (s: string) => spelledLine(s, 'gantt', (m) => warnings.add(m));
  const lines = ['gantt', ...settingLines(data, text, warnings)];
  const ids = taskIds(data, warnings);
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
      const items = ` :${taskItems(task, before, ids, data.dateFormat?.trim() || undefined).join(', ')}`;
      lines.push(`${named ? '    ' : '  '}${lineOpening(text(task.name).trim(), STATEMENTS, items)}${items}`);
      before = task;
    }
  });
  return { text: `${lines.join('\n')}\n`, warnings: warnings.all() };
}

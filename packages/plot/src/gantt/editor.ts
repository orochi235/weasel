/** Dragging a gantt's tasks to move them or change how long they run, and editing its text in place. */
import { withTitle } from '../chartTitle';
import type { PlotEditor } from '../editing/editors';
import type { PlotDatum } from '../marks/types';
import { compileGantt } from './compile';
import { snapGantt } from './dates';
import { scheduleGantt } from './schedule';
import { setGanttStartDay, setGanttEndDay, setGanttSectionName, setGanttTaskName } from './edit';
import { removeGanttSection, removeGanttTask } from './structure';
import type { GanttData } from './types';

/** The task a mark stands for, or `null` for a mark that stands for none the chart holds. */
function taskOf(data: GanttData, datum: PlotDatum | undefined): { section: number; task: number } | null {
  const { section, task } = datum ?? {};
  if (typeof section !== 'number' || typeof task !== 'number') return null;
  return data.sections[section]?.tasks[task] !== undefined ? { section, task } : null;
}

function setText(data: GanttData, datum: PlotDatum, text: string): GanttData {
  if (datum.edit === 'title') return withTitle(data, text);
  if (datum.edit === 'section' && typeof datum.section === 'number' && data.sections[datum.section] !== undefined) {
    return setGanttSectionName(data, datum.section, text);
  }
  const at = datum.edit === 'task' ? taskOf(data, datum) : null;
  return at === null ? data : setGanttTaskName(data, at.section, at.task, text);
}

/**
 * A task's bar takes a press anywhere in it, and a drag moves its start; a handle on its right edge changes its end.
 * A milestone's diamond only moves.
 */
export const ganttEditor: PlotEditor<GanttData> = {
  handle(data, { trait, pose }) {
    if ((trait.kind !== 'span' && trait.kind !== 'area') || taskOf(data, trait.datum) === null) return null;
    const cy = pose.y + pose.height / 2;
    if (trait.kind === 'area') return { at: { x: pose.x + pose.width / 2, y: cy }, cursor: 'move', part: 'move', box: pose };
    return [
      { at: { x: pose.x, y: cy }, cursor: 'move', part: 'move', box: pose },
      { at: { x: pose.x + pose.width, y: cy }, cursor: 'ew-resize', part: 'end' },
    ];
  },
  drag(data, trait, size, theme, measure, part) {
    const at = taskOf(data, trait.datum);
    if (at === null || (part !== 'move' && part !== 'end')) return null;
    const { layout } = compileGantt(data, size, theme, measure);
    const instant = (x: number) => snapGantt(layout.time.invert(x), layout.snap);
    const span = layout.schedule.spans[at.section]![at.task]!;
    if (part === 'move') {
      // A start the drag leaves in its own snap keeps what it follows.
      const was = snapGantt(span.start, layout.snap);
      return (p) => { const t = instant(p.x); return t === was ? data : setGanttStartDay(data, at.section, at.task, t); };
    }
    // A duration rounds to its own unit, which may be finer than the snap; a drag that stays on the end's own pixel
    // keeps it, fraction and all.
    const snaps = data.sections[at.section]!.tasks[at.task]!.end.kind === 'date';
    const endX = layout.time.position(span.end);
    return (p) => (Math.abs(p.x - endX) < 0.5 ? data
      : setGanttEndDay(data, at.section, at.task, snaps ? instant(p.x) : layout.time.invert(p.x)));
  },
  hold: (data) => ({ domain: scheduleGantt(data).domain }),
  text: setText,
  remove(data, datum) {
    const at = taskOf(data, datum);
    if (at !== null) return { list: 'task', at: [at.section, at.task], without: (d) => removeGanttTask(d, at.section, at.task) };
    const { section } = datum;
    if (datum.task !== undefined || typeof section !== 'number' || data.sections[section] === undefined) return null;
    return { list: 'section', at: [section], without: (d) => removeGanttSection(d, section) };
  },
};

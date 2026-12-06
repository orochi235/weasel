import { describe, expect, it } from 'vitest';
import { PLOT_THEME } from '../theme';
import { compileGantt } from './compile';
import { ganttEditor } from './editor';
import type { GanttData, GanttTask } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const SIZE = { width: 800, height: 400 };

const chart = (dateFormat: string, ...tasks: GanttTask[]): GanttData => ({ kind: 'gantt', dateFormat, sections: [{ tasks }] });

/** The drag `part` of task `task` takes, and where an instant stands on the chart's time axis. */
function dragOf(data: GanttData, task: number, part: 'move' | 'end') {
  const { marks, layout } = compileGantt(data, SIZE, PLOT_THEME, measure);
  const trait = marks.find((m) => m.key === `task:0:${task}`)!.data.plotMark;
  return { drag: ganttEditor.drag(data, trait, SIZE, PLOT_THEME, measure, part)!, x: (t: number) => layout.time.position(t), layout };
}

describe('dragging a gantt task', () => {
  it('snaps to the finest field its dateFormat writes, so a minute chart moves by the minute', () => {
    const data = chart('YYYY-MM-DD HH:mm', { name: 'a', start: { kind: 'date', date: '2026-01-05 09:15' }, end: { kind: 'duration', amount: 10, unit: 'm' } });
    const { drag, x } = dragOf(data, 0, 'move');
    expect(drag({ x: x(Date.UTC(2026, 0, 5, 9, 16, 10)), y: 0 }).sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '2026-01-05 09:16' });
  });
});

import { describe, expect, it } from 'vitest';
import { compilePlot } from '../plotData';
import { ganttSchema } from './schema';
import { PLOT_THEME } from '../theme';
import {
  insertGanttSection, insertGanttTask, moveGanttSection, moveGanttTaskToSection, removeGanttSection, removeGanttTask, reorderGanttTask,
  setGanttExcludes, setGanttSetting, setGanttTaskEnd, setGanttTaskId, setGanttTaskStart, setGanttTaskTags,
} from './structure';
import { scheduleGantt } from './schedule';
import { formatGanttEnd, formatGanttStart, parseGanttEnd, parseGanttStart } from './text';
import type { GanttData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compiles = (d: GanttData) => expect(compilePlot(d, { width: 600, height: 400 }, PLOT_THEME, measure).length).toBeGreaterThan(0);
const EMPTY: GanttData = { kind: 'gantt', sections: [] };

const CHAIN: GanttData = {
  kind: 'gantt',
  sections: [
    { name: 'A', tasks: [{ name: 'one', id: 'a1', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'duration', amount: 2, unit: 'd' } }] },
    { name: 'B', tasks: [
      { name: 'two', start: { kind: 'after', ids: ['a1'] }, end: { kind: 'until', ids: ['a1'] } },
      { name: 'three', start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'w' } },
    ] },
  ],
};

describe('gantt structure', () => {
  it('builds a gantt from nothing: a section of one task, then more tasks after it', () => {
    let d = insertGanttSection(EMPTY, 0);
    d = insertGanttTask(d, 0, 1);
    d = setGanttTaskStart(d, 0, 0, { kind: 'date', date: '2024-03-01' });
    expect(d.sections).toEqual([{
      name: 'Section 1',
      tasks: [
        { name: 'Task 1', start: { kind: 'date', date: '2024-03-01' }, end: { kind: 'duration', amount: 1, unit: 'd' } },
        { name: 'Task 2', start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' } },
      ],
    }]);
    compiles(d);
  });

  it('hands back the same chart for a start or end that is the task\'s own, whatever order its keys are in', () => {
    expect(setGanttTaskStart(CHAIN, 0, 0, { date: '2024-01-01', kind: 'date' })).toBe(CHAIN);
    expect(setGanttTaskEnd(CHAIN, 0, 0, { unit: 'd', amount: 2, kind: 'duration' })).toBe(CHAIN);
  });

  it('takes a removed task\'s id out of every dependency on it', () => {
    const d = removeGanttTask(CHAIN, 0, 0);
    expect(d.sections[1]!.tasks[0]).toEqual({ name: 'two', start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' } });
    expect(removeGanttSection(CHAIN, 0).sections[0]!.tasks[0]!.start).toEqual({ kind: 'previous' });
    compiles(d);
  });

  it('renames an id in every dependency, and refuses one another task holds', () => {
    const d = setGanttTaskId(CHAIN, 0, 0, 'first');
    expect(d.sections[1]!.tasks[0]).toMatchObject({ start: { kind: 'after', ids: ['first'] }, end: { kind: 'until', ids: ['first'] } });
    expect(() => setGanttTaskId(setGanttTaskId(CHAIN, 1, 0, 'b'), 1, 1, 'b')).toThrow(/already has id "b"/);
    expect(() => setGanttTaskId(CHAIN, 1, 0, 'a b')).toThrow(/no spaces/);
  });

  it('moves a task into another section, keeping its id and the dependencies on it', () => {
    const d = moveGanttTaskToSection(CHAIN, 0, 0, 1, 1);
    expect(d.sections.map((s) => s.tasks.map((t) => t.name))).toEqual([[], ['two', 'one', 'three']]);
    expect(d.sections[1]!.tasks[1]!.id).toBe('a1');
    expect(d.sections[1]!.tasks[0]!.start).toEqual({ kind: 'after', ids: ['a1'] });
    expect(moveGanttTaskToSection(CHAIN, 1, 0, 0).sections.map((s) => s.tasks.map((t) => t.name))).toEqual([['one', 'two'], ['three']]);
    expect(moveGanttTaskToSection(CHAIN, 1, 0, 1).sections[1]!.tasks.map((t) => t.name)).toEqual(['three', 'two']);
    expect(() => moveGanttTaskToSection(CHAIN, 0, 0, 5)).toThrow(/no section 5/);
    const abc: GanttData = { kind: 'gantt', sections: [{ tasks: ['A', 'B', 'C'].map((name) => ({ name, start: { kind: 'previous' }, end: { kind: 'duration', amount: 1, unit: 'd' } })) }] };
    const names = (d: GanttData) => d.sections[0]!.tasks.map((t) => t.name);
    expect(names(moveGanttTaskToSection(abc, 0, 0, 0, 2))).toEqual(['B', 'A', 'C']);
    expect(names(moveGanttTaskToSection(abc, 0, 0, 0, 3))).toEqual(['B', 'C', 'A']);
    expect(names(moveGanttTaskToSection(abc, 0, 2, 0, 0))).toEqual(['C', 'A', 'B']);
    compiles(d);
  });

  it('offers each section as a choice on a task row, choosing one moving the task there', () => {
    const tasks = ganttSchema.tables[0]!.children![0]!;
    const section = tasks.columns(CHAIN, [1]).find((c) => c.key === 'section')!;
    expect(section.type).toEqual({ kind: 'enum', options: ['1. A', '2. B'] });
    expect(section.get(CHAIN, [1], 0)).toBe('2. B');
    const d = section.set(CHAIN, [1], 0, '1. A');
    expect(d.sections.map((s) => s.tasks.map((t) => t.name))).toEqual([['one', 'two'], ['three']]);
    expect(section.set(CHAIN, [1], 0, 'nowhere')).toBe(CHAIN);
  });

  it('moves sections and tasks', () => {
    expect(moveGanttSection(CHAIN, 0, 1).sections.map((s) => s.name)).toEqual(['B', 'A']);
    expect(reorderGanttTask(CHAIN, 1, 0, 1).sections[1]!.tasks.map((t) => t.name)).toEqual(['three', 'two']);
  });

  it('sets tags in one order, each once, and the chart\'s settings', () => {
    expect(setGanttTaskTags(CHAIN, 0, 0, ['milestone', 'crit', 'crit']).sections[0]!.tasks[0]!.tags).toEqual(['crit', 'milestone']);
    expect(setGanttTaskTags(CHAIN, 0, 0, [])).toBe(CHAIN);
    const d = setGanttExcludes(setGanttSetting(setGanttSetting(CHAIN, 'axisFormat', '%m/%d'), 'todayMarker', 'off'), ['weekends', ' ']);
    expect(d).toMatchObject({ axisFormat: '%m/%d', todayMarker: 'off', excludes: ['weekends'] });
    expect(setGanttExcludes(setGanttSetting(setGanttSetting(d, 'axisFormat', ''), 'todayMarker', undefined), [])).toEqual(CHAIN);
    expect(setGanttTaskEnd(CHAIN, 0, 0, { kind: 'date', date: '2024-01-09' }).sections[0]!.tasks[0]!.end).toEqual({ kind: 'date', date: '2024-01-09' });
    compiles(d);
  });

  it('reads and writes starts and ends as Mermaid writes them', () => {
    for (const text of ['after a b', '2024-01-01', '']) expect(formatGanttStart(parseGanttStart(text))).toBe(text);
    for (const text of ['until a', '3d', '1.5h', '2024-01-01']) expect(formatGanttEnd(parseGanttEnd(text))).toBe(text);
    expect(parseGanttEnd('12ms')).toEqual({ kind: 'duration', amount: 12, unit: 'ms' });
  });

  it('stores a task\'s tags each once in one order, even when they match the tags it holds', () => {
    const messy: GanttData = { kind: 'gantt', sections: [{ tasks: [{ ...CHAIN.sections[0]!.tasks[0]!, tags: ['active', 'done', 'active'] }] }] };
    expect(setGanttTaskTags(messy, 0, 0, ['done', 'active']).sections[0]!.tasks[0]!.tags).toEqual(['done', 'active']);
    const empty: GanttData = { kind: 'gantt', sections: [{ tasks: [{ ...CHAIN.sections[0]!.tasks[0]!, tags: [] }] }] };
    expect(setGanttTaskTags(empty, 0, 0, []).sections[0]!.tasks[0]!.tags).toBeUndefined();
    const tidy = setGanttTaskTags(CHAIN, 0, 0, ['crit']);
    expect(setGanttTaskTags(tidy, 0, 0, ['crit', 'crit'])).toBe(tidy);
  });

  it('sets excludes whose dates hold commas entry by entry', () => {
    const d: GanttData = { ...CHAIN, dateFormat: 'YYYY[,]MM-DD', excludes: ['2026,01-05'] };
    expect(setGanttExcludes(d, ['2026', '01-05']).excludes).toEqual(['2026', '01-05']);
    expect(setGanttExcludes(d, [' 2026,01-05 '])).toBe(d);
  });

  it('keeps a task\'s start when the Start column is handed a value that is not text', () => {
    const start = ganttSchema.tables[0]!.children![0]!.columns(CHAIN, [1]).find((c) => c.key === 'start')!;
    for (const v of [false, 3]) expect(start.set(CHAIN, [1], 0, v)).toBe(CHAIN);
    expect(start.set(CHAIN, [1], 0, '').sections[1]!.tasks[0]!.start).toEqual({ kind: 'previous' });
  });

  it('refuses an end whose amount is too large for a number', () => {
    const huge = `${'9'.repeat(309)}d`;
    expect(parseGanttEnd(huge).kind).not.toBe('duration');
    const end = ganttSchema.tables[0]!.children![0]!.columns(CHAIN, [0]).find((c) => c.key === 'end')!;
    expect(end.set(CHAIN, [0], 0, huge)).toBe(CHAIN);
  });

  it('reads an end that is a date in the chart\'s format as that date before trying a duration', () => {
    expect(parseGanttEnd('2027d', 'YYYY[d]')).toEqual({ kind: 'date', date: '2027d' });
    expect(parseGanttEnd('5d', 'YYYY[d]')).toEqual({ kind: 'duration', amount: 5, unit: 'd' });
    const d: GanttData = { ...CHAIN, dateFormat: 'YYYY[d]' };
    const end = ganttSchema.tables[0]!.children![0]!.columns(d, [0]).find((c) => c.key === 'end')!;
    expect(end.set(d, [0], 0, '2027d').sections[0]!.tasks[0]!.end).toEqual({ kind: 'date', date: '2027d' });
  });

  it('writes a duration whose plain text would read as a date in the chart\'s format so it reads back as the duration', () => {
    const d: GanttData = { kind: 'gantt', dateFormat: 'YYYY[d]', sections: [{ tasks: [{ name: 't', start: { kind: 'date', date: '2026d' }, end: { kind: 'duration', amount: 2027, unit: 'd' } }] }] };
    const end = ganttSchema.tables[0]!.children![0]!.columns(d, [0]).find((c) => c.key === 'end')!;
    const text = end.get(d, [0], 0) as string;
    expect(text).toBe('2027.0d');
    expect(end.set(d, [0], 0, text)).toBe(d);
    expect(formatGanttEnd({ kind: 'duration', amount: 1.5, unit: 'd' }, 'YYYY[d]')).toBe('1.5d');
    expect(formatGanttEnd({ kind: 'duration', amount: 1.5, unit: 'd' }, 'X[d]')).toBe('1.5d');
    expect(formatGanttEnd({ kind: 'duration', amount: 5, unit: 'd' }, 'D[d]')).toBe('5.0d');
    expect(parseGanttEnd('5.0d', 'D[d]')).toEqual({ kind: 'duration', amount: 5, unit: 'd' });
  });

  it('rewrites the dates in a new date format, so the tasks stay put, and leaves a date that did not read as typed', () => {
    const d: GanttData = {
      kind: 'gantt', excludes: ['weekends', '2024-01-03'],
      sections: [{ tasks: [
        { name: 'one', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'date', date: '2024-01-09' } },
        { name: 'two', start: { kind: 'date', date: 'soon' }, end: { kind: 'duration', amount: 2, unit: 'd' } },
      ] }],
    };
    const field = ganttSchema.fields.find((f) => f.key === 'dateFormat')!;
    const next = field.set(d, 'DD/MM/YYYY');
    expect(next.dateFormat).toBe('DD/MM/YYYY');
    expect(next.sections[0]!.tasks.map((t) => [t.start, t.end])).toEqual([
      [{ kind: 'date', date: '01/01/2024' }, { kind: 'date', date: '09/01/2024' }],
      [{ kind: 'date', date: 'soon' }, { kind: 'duration', amount: 2, unit: 'd' }],
    ]);
    expect(next.excludes).toEqual(['weekends', '03/01/2024']);
    expect(scheduleGantt(next).spans).toEqual(scheduleGantt(d).spans);
    expect(field.set(next, undefined)).toEqual(d);
  });

  it('refuses a date format that cannot write a date the chart holds as the same instant', () => {
    const field = ganttSchema.fields.find((f) => f.key === 'dateFormat')!;
    const timed: GanttData = {
      kind: 'gantt', dateFormat: 'YYYY-MM-DD HH:mm',
      sections: [{ tasks: [
        { name: 'one', id: 'a', start: { kind: 'date', date: '2026-01-05 14:00' }, end: { kind: 'duration', amount: 2, unit: 'h' } },
        { name: 'two', start: { kind: 'after', ids: ['a'] }, end: { kind: 'duration', amount: 1, unit: 'd' } },
      ] }],
    };
    expect(field.set(timed, 'YYYY-MM-DD')).toBe(timed);
    expect(field.set(timed, 'YY-MM-DD HH:mm').sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '26-01-05 14:00' });
    expect(field.set({ ...timed, sections: [{ tasks: [{ ...timed.sections[0]!.tasks[0]!, start: { kind: 'date', date: '2070-01-05 14:00' } }] }] }, 'YY-MM-DD HH:mm').dateFormat).toBe('YYYY-MM-DD HH:mm');
    const midnight: GanttData = { ...timed, sections: [{ tasks: [{ ...timed.sections[0]!.tasks[0]!, start: { kind: 'date', date: '2026-01-05 00:00' } }] }] };
    expect(field.set(midnight, 'YYYY-MM-DD').sections[0]!.tasks[0]!.start).toEqual({ kind: 'date', date: '2026-01-05' });
  });

  it('takes a date format that keeps only the day of an excluded date', () => {
    const field = ganttSchema.fields.find((f) => f.key === 'dateFormat')!;
    const d: GanttData = { kind: 'gantt', dateFormat: 'YYYY-MM-DD HH:mm', excludes: ['2026-01-07 09:30'], sections: [{ tasks: [] }] };
    expect(field.set(d, 'YYYY-MM-DD').excludes).toEqual(['2026-01-07']);
    expect(field.set(d, 'MM-DD')).toBe(d);
  });
});

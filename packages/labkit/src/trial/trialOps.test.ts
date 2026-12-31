import type { History } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import type { TrialRecord } from '../state/types';
import { addTrial, cloneTrial, closeTrial, reorderTrials, resetTrial, swapTrial } from './trialOps';

interface CounterState {
  count: number;
}
interface CounterConfig {
  step: number;
}

const counter: Instrument<CounterState, CounterConfig> = {
  name: 'Counter',
  defaultConfig: () => ({ step: 1 }),
  initialState: (config) => ({ count: 0 * config.step }),
  render: () => null,
};

const counterWithCanvas: Instrument<CounterState, CounterConfig> = {
  ...counter,
  name: 'CounterCanvas',
  canvas: {
    layers: [],
    initialView: { zoom: 2, pan: { x: 5, y: 7 } },
  },
};

interface SubjectConfig {
  subject: string;
  zoom: number;
}

const subjectInstrument: Instrument<{ label: string }, SubjectConfig> = {
  name: 'Subject',
  defaultConfig: () => ({ subject: 'none', zoom: 1 }),
  initialState: (config) => ({ label: config.subject.toUpperCase() }),
  render: () => null,
};

const schemaInstrument = defineInstrument({
  name: 'Schemed',
  config: f.schema({
    cols: f.number(3).initial(AUTO),
    gap: f.number(12),
    grid: f.group({ size: f.number(4) }),
  }),
  initialState: () => ({}),
  render: () => null,
});

const instruments: Instrument[] = [
  counter as Instrument,
  counterWithCanvas as Instrument,
  subjectInstrument as Instrument,
  schemaInstrument as Instrument,
];

function head<T>(arr: T[]): T {
  const first = arr[0];
  if (first === undefined) throw new Error('expected non-empty array');
  return first;
}

describe('addTrial', () => {
  it('appends a new record using defaultConfig and initialState', () => {
    const out = addTrial([], instruments, 'Counter');
    expect(out).toHaveLength(1);
    expect(out[0]?.instrumentName).toBe('Counter');
    expect(out[0]?.config).toEqual({ step: 1 });
    expect(out[0]?.state).toEqual({ count: 0 });
  });

  it('assigns a unique id', () => {
    const a = addTrial([], instruments, 'Counter');
    const b = addTrial(a, instruments, 'Counter');
    expect(b).toHaveLength(2);
    expect(b[0]?.id).not.toBe(b[1]?.id);
  });

  it('uses canvas.initialView when present', () => {
    const out = addTrial([], instruments, 'CounterCanvas');
    expect(out[0]?.view).toEqual({ zoom: 2, pan: { x: 5, y: 7 } });
  });

  it('defaults view when canvas absent', () => {
    const out = addTrial([], instruments, 'Counter');
    expect(out[0]?.view).toEqual({ zoom: 1, pan: { x: 0, y: 0 } });
  });

  it('throws when instrumentName is unknown', () => {
    expect(() => addTrial([], instruments, 'Missing')).toThrow();
  });

  it('does not mutate input array', () => {
    const arr: TrialRecord[] = [];
    addTrial(arr, instruments, 'Counter');
    expect(arr).toHaveLength(0);
  });

  it('overlays a seed config on the instrument defaults', () => {
    const out = addTrial([], instruments, 'Subject', { config: { subject: 'brick' } });
    expect(out[0]?.config).toEqual({ subject: 'brick', zoom: 1 });
  });

  it('seeds the config before initialState reads it', () => {
    const out = addTrial([], instruments, 'Subject', { config: { subject: 'brick' } });
    expect(out[0]?.state).toEqual({ label: 'BRICK' });
  });

  it('gives each trial the seed it was opened with', () => {
    const a = addTrial([], instruments, 'Subject', { config: { subject: 'one' } });
    const b = addTrial(a, instruments, 'Subject', { config: { subject: 'two' } });
    expect(b.map((t) => (t.config as SubjectConfig).subject)).toEqual(['one', 'two']);
    expect(b.map((t) => (t.state as { label: string }).label)).toEqual(['ONE', 'TWO']);
  });

  it('ignores a seed key whose value is undefined', () => {
    const out = addTrial([], instruments, 'Subject', { config: { subject: undefined } });
    expect(out[0]?.config).toEqual({ subject: 'none', zoom: 1 });
  });

  it('keeps a seed key `__proto__` as its own key, as a parsed seed holds it', () => {
    const seed = JSON.parse('{"subject": "brick", "__proto__": { "subject": "proto" }}');
    const out = addTrial([], instruments, 'Subject', { config: seed });
    const config = out[0]?.config as Record<string, unknown>;
    expect(Object.getPrototypeOf(config)).toBe(Object.prototype);
    expect(Object.hasOwn(config, '__proto__')).toBe(true);
    expect(config.subject).toBe('brick');
  });

  it('opens a trial with the schema-declared auto paths already unpinned', () => {
    const out = addTrial([], instruments, 'Schemed');
    expect(out[0]?.auto).toEqual(['cols']);
  });

  it('honors auto in a seed config and keeps the sentinel out of the record', () => {
    const out = addTrial([], instruments, 'Schemed', { config: { gap: AUTO } });
    expect(out[0]?.auto).toContain('gap');
    expect(out[0]?.autoSeed).toEqual(['gap']);
    expect((out[0]?.config as { gap: number } | undefined)?.gap).toBe(12);
    expect(out[0]?.configSeed).not.toHaveProperty('gap');
  });

  it('keeps a seed value that is an object but not a config branch', () => {
    const when = new Date('2020-01-01T00:00:00Z');
    const out = addTrial([], instruments, 'Counter', {
      config: { at: when } as unknown as Partial<CounterConfig>,
    });
    expect((out[0]?.config as { at: unknown } | undefined)?.at).toBe(when);
  });

  it('honors auto at a nested seed path', () => {
    const out = addTrial([], instruments, 'Schemed', { config: { grid: { size: AUTO } } });
    expect(out[0]?.auto).toContain('grid.size');
    expect((out[0]?.config as { grid: { size: number } } | undefined)?.grid.size).toBe(4);
  });

  it('leaves a trial with no auto field when nothing is unpinned', () => {
    const out = addTrial([], instruments, 'Counter');
    expect(out[0]?.auto).toBeUndefined();
  });
});

describe('cloneTrial', () => {
  it('inserts clone immediately after source with new id', () => {
    const a = addTrial([], instruments, 'Counter');
    const sourceId = head(a).id;
    const cloned = cloneTrial(a, sourceId);
    expect(cloned).toHaveLength(2);
    expect(cloned[0]?.id).toBe(sourceId);
    expect(cloned[1]?.id).not.toBe(sourceId);
    expect(cloned[1]?.instrumentName).toBe('Counter');
  });

  it('deep-copies config/state/view', () => {
    const a = addTrial([], instruments, 'Counter');
    const cloned = cloneTrial(a, head(a).id);
    expect(cloned[1]?.config).not.toBe(cloned[0]?.config);
    expect(cloned[1]?.state).not.toBe(cloned[0]?.state);
    expect(cloned[1]?.view).not.toBe(cloned[0]?.view);
  });

  it('does not mutate input', () => {
    const a = addTrial([], instruments, 'Counter');
    const before = a.length;
    cloneTrial(a, head(a).id);
    expect(a).toHaveLength(before);
  });
});

describe('closeTrial', () => {
  it('removes the trial with the given id', () => {
    let arr = addTrial([], instruments, 'Counter');
    arr = addTrial(arr, instruments, 'Counter');
    const closed = closeTrial(arr, head(arr).id);
    expect(closed).toHaveLength(1);
    expect(closed[0]?.id).toBe(arr[1]?.id);
  });

  it('is a no-op when only one trial remains', () => {
    const arr = addTrial([], instruments, 'Counter');
    const closed = closeTrial(arr, head(arr).id);
    expect(closed).toEqual(arr);
  });
});

describe('resetTrial', () => {
  it('resets config and state to defaults; preserves instrumentName', () => {
    const arr = addTrial([], instruments, 'Counter');
    const id = head(arr).id;
    head(arr).config = { step: 99 } as CounterConfig;
    head(arr).state = { count: 42 } as CounterState;
    const reset = resetTrial(arr, id, instruments);
    expect(reset[0]?.config).toEqual({ step: 1 });
    expect(reset[0]?.state).toEqual({ count: 0 });
    expect(reset[0]?.instrumentName).toBe('Counter');
  });

  it('resets view to canvas.initialView when present', () => {
    const arr = addTrial([], instruments, 'CounterCanvas');
    head(arr).view = { zoom: 9, pan: { x: 9, y: 9 } };
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]?.view).toEqual({ zoom: 2, pan: { x: 5, y: 7 } });
  });

  it('starts the undo afresh: drops the live history and the saved undo', () => {
    const arr = addTrial([], instruments, 'Counter');
    head(arr).history = {} as History;
    head(arr).undo = { entries: [] } as unknown as TrialRecord['undo'];
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]).not.toHaveProperty('history');
    expect(reset[0]).not.toHaveProperty('undo');
  });

  it('drops where its clock stood, so one not mounted opens afresh', () => {
    const arr = addTrial([], instruments, 'Counter');
    head(arr).clock = { elapsed: 500, rate: 0 };
    expect(resetTrial(arr, head(arr).id, instruments)[0]).not.toHaveProperty('clock');
  });

  it('keeps the marks but not their undo history', () => {
    const arr = addTrial([], instruments, 'Counter');
    head(arr).annotations = { version: 1, scenes: { a: {} }, history: { undoable: [] } };
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]?.annotations).toEqual({ version: 1, scenes: { a: {} } });
  });

  it('does not mutate input', () => {
    const arr = addTrial([], instruments, 'Counter');
    head(arr).config = { step: 99 } as CounterConfig;
    resetTrial(arr, head(arr).id, instruments);
    expect((arr[0]?.config as CounterConfig | undefined)?.step).toBe(99);
  });

  it('restores the seed the trial was opened with, not the bare defaults', () => {
    let arr = addTrial([], instruments, 'Subject', { config: { subject: 'one' } });
    arr = addTrial(arr, instruments, 'Subject', { config: { subject: 'two' } });
    head(arr).config = { subject: 'edited', zoom: 4 } as SubjectConfig;
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]?.config).toEqual({ subject: 'one', zoom: 1 });
    expect(reset[0]?.state).toEqual({ label: 'ONE' });
    expect(reset[1]?.config).toEqual({ subject: 'two', zoom: 1 });
  });

  it('un-pins the paths the trial opened auto again, from schema and from seed', () => {
    const arr = addTrial([], instruments, 'Schemed', { config: { gap: AUTO } });
    head(arr).auto = [];
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect([...(reset[0]?.auto ?? [])].sort()).toEqual(['cols', 'gap']);
  });

  it('opens pinned at a seed value the schema would start auto, and resets so', () => {
    const arr = addTrial([], instruments, 'Schemed', { config: { cols: 8 } });
    expect(head(arr).config).toMatchObject({ cols: 8 });
    expect(head(arr).auto ?? []).not.toContain('cols');
    head(arr).auto = ['cols'];
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]?.auto ?? []).not.toContain('cols');
    expect(reset[0]?.config).toMatchObject({ cols: 8 });
  });

  it('leaves a seed key given as undefined to the schema, auto included', () => {
    const arr = addTrial([], instruments, 'Schemed', { config: { cols: undefined } });
    expect(head(arr).auto).toEqual(['cols']);
  });

  it('pins a path the user un-pinned that the trial did not open on', () => {
    const arr = addTrial([], instruments, 'Schemed');
    head(arr).auto = ['cols', 'grid.size'];
    const reset = resetTrial(arr, head(arr).id, instruments);
    expect(reset[0]?.auto).toEqual(['cols']);
  });
});

describe('reorderTrials', () => {
  const ws = (id: string) =>
    ({
      id,
      instrumentName: 'T',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    }) as never;

  it('reorders to match the given ids', () => {
    const next = reorderTrials([ws('a'), ws('b'), ws('c')], ['c', 'a', 'b']);
    expect(next.map((w) => w.id)).toEqual(['c', 'a', 'b']);
  });

  it('drops ids that no longer exist rather than resurrecting them', () => {
    const next = reorderTrials([ws('a'), ws('b')], ['gone', 'b', 'a']);
    expect(next.map((w) => w.id)).toEqual(['b', 'a']);
  });

  it('keeps unmentioned trials, after the named ones', () => {
    const next = reorderTrials([ws('a'), ws('b'), ws('c')], ['c']);
    expect(next.map((w) => w.id)).toEqual(['c', 'a', 'b']);
  });

  it('places a trial named twice once, where it was first named', () => {
    const next = reorderTrials([ws('a'), ws('b'), ws('c')], ['b', 'a', 'b']);
    expect(next.map((w) => w.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('a size-aware initial view', () => {
  const sized = {
    name: 'Sized',
    initialState: () => ({}),
    render: () => null,
    canvas: {
      initialView: ({ width, height }: { width: number; height: number }) => ({
        zoom: 1,
        pan: { x: width / 2, y: height / 2 },
      }),
      layers: [],
    },
  } as unknown as Instrument;

  it('leaves the view unplaced, because the canvas has no size yet', () => {
    const [trial] = addTrial([], [sized], 'Sized');
    expect(trial?.view).toBeNull();
  });
});

describe('swapTrial', () => {
  const instruments = [counter, subjectInstrument];
  const three = (): TrialRecord[] =>
    addTrial(
      addTrial(addTrial([], instruments, 'Counter'), instruments, 'Counter'),
      instruments,
      'Counter',
    );

  it('puts a fresh trial of the other instrument in the same place', () => {
    const trials = three();
    const target = trials[1] as TrialRecord;
    const next = swapTrial(trials, instruments, target.id, 'Subject', {
      config: { subject: 'moon' },
    });
    expect(next).toHaveLength(3);
    expect(next[0]).toBe(trials[0]);
    expect(next[2]).toBe(trials[2]);
    const swapped = next[1] as TrialRecord;
    expect(swapped.id).not.toBe(target.id);
    expect(swapped.instrumentName).toBe('Subject');
    expect(swapped.config).toEqual({ subject: 'moon', zoom: 1 });
    expect(swapped.state).toEqual({ label: 'MOON' });
    expect(swapped.configSeed).toEqual({ subject: 'moon' });
    expect(swapped.history).toBeUndefined();
  });

  it('keeps the width the trial’s sidebar was dragged to', () => {
    const trials = three().map((t, i) => (i === 1 ? { ...t, sidebarWidth: 312 } : t));
    const next = swapTrial(trials, instruments, (trials[1] as TrialRecord).id, 'Subject');
    expect(next[1]?.sidebarWidth).toBe(312);
  });

  it('returns the list untouched for an id it does not hold', () => {
    const trials = three();
    expect(swapTrial(trials, instruments, 'nope', 'Subject')).toBe(trials);
  });
});

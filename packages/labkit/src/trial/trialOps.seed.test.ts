import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import { addTrial, cloneTrial, resetTrial } from './trialOps';

const mapped: Instrument<{ count: number }, Map<string, number>> = {
  name: 'Mapped',
  defaultConfig: () => new Map([['count', 3]]),
  initialState: (config) => ({ count: config.get('count') ?? 0 }),
  render: () => null,
};

describe('addTrial with a config that is not a record', () => {
  it('keeps the default whole with an empty seed', () => {
    const [record] = addTrial([], [mapped as Instrument], 'Mapped', { config: {} });
    expect(record?.config).toBeInstanceOf(Map);
    expect(record?.state).toEqual({ count: 3 });
  });
});

const windowed = defineInstrument({
  name: 'Windowed',
  config: f.schema({
    size: f
      .number(10)
      .auto(() => 20)
      .initial(AUTO),
  }),
  initialState: (config: { size: number }) => ({ slots: config.size }),
  render: () => null,
});

describe('a trial opening with a setting auto', () => {
  it('hands initialState the resolved value, as its first render reads it, on Add and on Reset', () => {
    const added = addTrial([], [windowed as Instrument], 'Windowed');
    expect(added[0]?.state).toEqual({ slots: 20 });
    const id = added[0]?.id ?? '';
    const reset = resetTrial(added, id, [windowed as Instrument]);
    expect(reset[0]?.state).toEqual({ slots: 20 });
  });
});

describe('cloneTrial', () => {
  it('owns its reset seed and its marks rather than sharing them with the original', () => {
    const opened = addTrial([], [windowed as Instrument], 'Windowed', {
      config: { size: 4 },
    });
    const source = opened[0];
    if (!source) throw new Error('expected a trial');
    const marked = [{ ...source, annotations: { marks: [{ at: { x: 1 } }] } }];
    const [original, copy] = cloneTrial(marked, source.id);
    expect(copy?.configSeed).toEqual(original?.configSeed);
    expect(copy?.configSeed).not.toBe(original?.configSeed);
    expect(copy?.annotations).toEqual(original?.annotations);
    expect(copy?.annotations).not.toBe(original?.annotations);
  });
});

class Tally {
  constructor(readonly n: number) {}
  next(): number {
    return this.n + 1;
  }
}

const tallied: Instrument<Tally, Record<string, never>> = {
  name: 'Tallied',
  defaultConfig: () => ({}),
  initialState: () => new Tally(2),
  serialize: (state) => state.n,
  deserialize: (data) => new Tally(data as number),
  render: () => null,
};

describe('cloneTrial with an instrument that serializes its state', () => {
  it('copies the state through serialize and deserialize, so the clone keeps its methods', () => {
    const list = [tallied as Instrument];
    const opened = addTrial([], list, 'Tallied');
    const [, copy] = cloneTrial(opened, opened[0]?.id ?? '', list);
    const state = copy?.state as Tally;
    expect(state).toBeInstanceOf(Tally);
    expect(state).not.toBe(opened[0]?.state);
    expect(state.next()).toBe(3);
  });
});

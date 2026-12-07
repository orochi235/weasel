import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { defineInstrument } from '../instrument/defineInstrument';
import type { Instrument } from '../instrument/types';
import { addTrial, resetTrial } from './trialOps';

const mapped: Instrument<{ count: number }, Map<string, number>> = {
  name: 'Mapped',
  defaultConfig: () => new Map([['count', 3]]),
  initialState: (config) => ({ count: config.get('count') ?? 0 }),
  render: () => null,
};

describe('addTrial with a config that is not a record', () => {
  it('keeps the default whole when no seed is given', () => {
    const [record] = addTrial([], [mapped as Instrument], 'Mapped');
    expect(record?.config).toBeInstanceOf(Map);
    expect(record?.state).toEqual({ count: 3 });
  });
});

const windowed = defineInstrument({
  name: 'Windowed',
  config: f.schema({ size: f.number(10).auto(() => 20).initial(AUTO) }),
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

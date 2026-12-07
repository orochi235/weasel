import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { addTrial } from './trialOps';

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

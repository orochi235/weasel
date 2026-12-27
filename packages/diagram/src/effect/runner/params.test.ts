import { describe, expect, it } from 'vitest';
import { paramValues } from './params';

describe('paramValues', () => {
  it('keys by id else label, preferring the control value', () => {
    expect(
      paramValues({
        id: 's',
        title: 'S',
        params: [
          { id: 'f', label: 'freq', value: '440 Hz', control: { kind: 'number', value: 440 } },
          { label: 'note', value: 'A4' },
        ],
      }),
    ).toEqual({ f: 440, note: 'A4' });
  });

  it('keeps the first of two params with one key, a label that repeats an id included', () => {
    const params = [{ id: 'mix', label: 'Mix', value: '1' }, { label: 'mix', value: '2' }, { label: 'gain', value: '3' }, { label: 'gain', value: '4' }];
    expect(paramValues({ id: 's', title: 'S', params })).toEqual({ mix: '1', gain: '3' });
  });
});

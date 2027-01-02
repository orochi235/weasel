import { describe, expect, it } from 'vitest';
import { prefLeafAt, prefValueAt, type PrefLeaf } from '../index';
import { BENCH_PATHS, benchKinds, benchSchemas, differingValue, SAMPLE_KEY, sampleLeafOf } from './kindBench';
import { typeChoice } from './types';

describe('benchSchemas', () => {
  it('puts the one leaf where each surface reads it', () => {
    const leaf = sampleLeafOf('number');
    const s = benchSchemas(leaf);
    expect(prefLeafAt(s.form, BENCH_PATHS.form)).toBe(leaf);
    expect(prefLeafAt(s.bar, BENCH_PATHS.bar)).toBe(leaf);
    expect(prefLeafAt(s.popover, BENCH_PATHS.popover)).toBe(leaf);
    expect(prefLeafAt(s.menu, BENCH_PATHS.menu)).toBe(leaf);
    expect(s.panel.members[BENCH_PATHS.panel]).toBe(leaf);
    expect(prefValueAt({ data: { [SAMPLE_KEY]: 3 } }, BENCH_PATHS.panel)).toBe(3);
  });
});

describe('benchKinds', () => {
  it('offers the built-in kinds less union and alias, then the host kinds and types', () => {
    const type = { kind: 'number', name: 'Gap', description: '', default: 4, type: 'Gap' } as PrefLeaf;
    const kinds = benchKinds({ swatch: {}, number: {} }, [type]);
    expect(kinds.builtin.map((k) => k.value)).toContain('number');
    expect(kinds.builtin.map((k) => k.value)).not.toContain('union');
    expect(kinds.builtin.map((k) => k.value)).not.toContain('alias');
    expect(kinds.custom).toEqual([{ value: 'swatch', label: 'swatch' }]);
    expect(kinds.types).toEqual([{ value: typeChoice('Gap'), label: 'Gap' }]);
  });
});

describe('sampleLeafOf', () => {
  it('names a kind after itself and keeps a type as declared', () => {
    expect(sampleLeafOf('color').name).toBe('Sample color');
    const type = { kind: 'number', name: 'Gap', description: '', default: 4, type: 'Gap' } as PrefLeaf;
    expect(sampleLeafOf(typeChoice('Gap'), [type])).toEqual(type);
  });
});

describe('differingValue', () => {
  it('steps a number back from its max', () => {
    expect(differingValue({ kind: 'number', name: '', description: '', default: 0, max: 10, step: 2 } as PrefLeaf, 10)).toBe(8);
    expect(differingValue({ kind: 'number', name: '', description: '', default: 0 } as PrefLeaf, 3)).toBe(4);
  });
  it('picks another option of an enum, and nothing for a kind with no plain other', () => {
    const e = { kind: 'enum', name: '', description: '', default: 'a', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } as PrefLeaf;
    expect(differingValue(e, 'a')).toBe('b');
    expect(differingValue(sampleLeafOf('field'), '')).toBeUndefined();
  });

  it('adds an entry to empty collections and removes one from populated collections', () => {
    const list = sampleLeafOf('list');
    const map = sampleLeafOf('map');
    expect(differingValue(list, [])).toEqual(['']);
    expect(differingValue(list, ['sample'])).toEqual([]);
    expect(differingValue(map, {})).toEqual({ sample: '' });
    expect(differingValue(map, { sample: '' })).toEqual({});
  });
});

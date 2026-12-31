import { describe, expect, expectTypeOf, it } from 'vitest';
import { isPrefCoreLeaf, repairPrefValue, type PrefLeaf } from '@weasel-js/prefs-schema';
import { namedPrefType } from './type';

const Stop = namedPrefType('GradientStop', {
  kind: 'object', name: 'Stop', description: '', default: { at: 0.5 },
  children: { at: { kind: 'number', name: 'At', description: '', default: 0.5, min: 0, max: 1 } },
} as PrefLeaf);

describe('namedPrefType', () => {
  it('replaces the name and preserves the leaf kind in the type', () => {
    const length = { kind: 'number', name: 'Length', description: '', default: 1, type: 'Length' } as const;
    const width = namedPrefType('Width', length);
    expectTypeOf(width.type).toEqualTypeOf<'Width'>();
    expectTypeOf(width.kind).toEqualTypeOf<'number'>();
    expectTypeOf(Stop.type).toEqualTypeOf<'GradientStop'>();
    if (!isPrefCoreLeaf(Stop) || Stop.kind !== 'object') throw new Error('not an object leaf');
    expect(Stop.children).toHaveProperty('at');
  });

  it('names the leaf and leaves the rest of it as it was', () => {
    expect(Stop).toMatchObject({ type: 'GradientStop', kind: 'object', name: 'Stop' });
  });

  it('keeps its name through a spread at the place it is used', () => {
    expect({ ...Stop, name: 'First stop' }).toMatchObject({ type: 'GradientStop', name: 'First stop' });
  });

  it('repairs as the leaf it wraps', () => {
    expect(repairPrefValue(Stop, { at: 7 })).toEqual({ at: 1 });
  });
});

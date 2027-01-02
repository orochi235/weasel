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

it('keeps storage-bound and fixed-value layer options exclusive', () => {
  type Layer = import('./layers').PrefLayer;
  type SetLayer = import('./store').PrefsStore<import('@weasel-js/prefs-schema').PrefGroup>['setLayer'];
  type Source = Exclude<Parameters<SetLayer>[1], undefined>;
  type Storage = { storage: NonNullable<Layer['storage']> };
  type Fixed = { values: Record<string, unknown> };
  expectTypeOf<Storage & Fixed & { name: string }>().not.toExtend<Layer>();
  expectTypeOf<Storage & { locks: string[]; name: string }>().not.toExtend<Layer>();
  expectTypeOf<Storage & { version: number; name: string }>().not.toExtend<Layer>();
  expectTypeOf<Fixed & { readOnly: true; name: string }>().not.toExtend<Layer>();
  expectTypeOf<Fixed & { prefix: string; name: string }>().not.toExtend<Layer>();
  expectTypeOf<Storage & Fixed>().not.toExtend<Source>();
  expectTypeOf<Storage & { locks: string[] }>().not.toExtend<Source>();
  expectTypeOf<Storage & { version: number }>().not.toExtend<Source>();
  expectTypeOf<Fixed & { readOnly: true }>().not.toExtend<Source>();
  expectTypeOf<Fixed & { prefix: string }>().not.toExtend<Source>();
});

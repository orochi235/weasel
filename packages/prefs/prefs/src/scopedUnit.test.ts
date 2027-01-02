import { describe, expect, it } from 'vitest';
import type { UnitScope } from '@weasel-js/quantity';
import { type PrefLeaf, type PrefNumber, type PrefObject, prefUnitAccepts, resolvePrefUnit } from '@weasel-js/prefs-schema';
import { prefLeafInUnitScopes, unitScopedPrefUnit } from './scopedUnit';

const INCHES: UnitScope = { system: { base: 'in', units: { in: 1, ft: 12 } } };
const MM: UnitScope = { system: { base: 'mm', units: { mm: 1, cm: 10 } }, scale: 1 / 25.4 };
const CM: UnitScope = { system: { base: 'cm', units: { cm: 1 } }, scale: 10 };

const X: PrefNumber = { kind: 'number', name: 'X', description: 'x', default: 0, measure: 'length' };

describe('unitScopedPrefUnit', () => {
  it('shows a world value in the innermost scope\'s base unit', () => {
    const unit = resolvePrefUnit(unitScopedPrefUnit([INCHES, MM]));
    expect(unit.suffix).toBe('mm');
    expect(unit.toDisplay(1)).toBeCloseTo(25.4, 9);
    expect(unit.fromDisplay(25.4)).toBeCloseTo(1, 9);
  });

  it('runs through every scope between', () => {
    // 1cm in the inner scope is 10mm, which is 10 / 25.4 in.
    const unit = resolvePrefUnit(unitScopedPrefUnit([INCHES, MM, CM]));
    expect(unit.suffix).toBe('cm');
    expect(unit.fromDisplay(1)).toBeCloseTo(10 / 25.4, 9);
  });

  it('keeps the scale exact under a scope whose offset dwarfs it', () => {
    const FAR: UnitScope = { system: { base: 'u', units: { u: 1 } }, scale: { factor: 1e-9, offset: 1e9 } };
    const unit = unitScopedPrefUnit([INCHES, FAR], { measure: 'position' });
    expect(unit.scale).toBe(1e-9);
    expect(resolvePrefUnit(unit).fromDisplay(1)).toBe(1e9 + 1e-9);
  });

  it('drops a display offset the scope cancels', () => {
    const SHIFTED: UnitScope = { system: { base: 'u', units: { u: 1, v: { factor: 1, offset: 10 } } }, scale: { factor: 1, offset: -10 } };
    const unit = unitScopedPrefUnit([INCHES, SHIFTED], { measure: 'position', display: 'v' });
    expect(unit.offset).toBeUndefined();
    expect(resolvePrefUnit(unit).fromDisplay(5)).toBe(5);
  });

  it('takes every unit of the innermost system as typed text', () => {
    expect(prefUnitAccepts(unitScopedPrefUnit([INCHES, MM]))).toEqual({ mm: 1, cm: 10 });
  });

  it('is the root unit itself under the root alone', () => {
    expect(unitScopedPrefUnit([INCHES])).toMatchObject({ suffix: 'in', scale: 1 });
  });

  it('shows another unit of the system when asked', () => {
    const unit = resolvePrefUnit(unitScopedPrefUnit([INCHES, MM], { display: 'cm' }));
    expect(unit.toDisplay(1)).toBeCloseTo(2.54, 9);
  });
});

describe('prefLeafInUnitScopes', () => {
  it('adds a scope\'s offset to a position and not to a length', () => {
    const shifted: UnitScope = { ...MM, scale: { factor: 2, offset: 100 } };
    const typed = (measure: 'length' | 'position') =>
      resolvePrefUnit((prefLeafInUnitScopes({ ...X, measure }, [INCHES, shifted]) as PrefNumber).unit!).fromDisplay(5);
    expect(typed('length')).toBe(10);
    expect(typed('position')).toBe(110);
  });

  it('gives a length the unit of the scopes it is shown in', () => {
    const leaf = prefLeafInUnitScopes(X, [INCHES, MM]) as PrefNumber;
    expect(leaf.unit).toEqual(unitScopedPrefUnit([INCHES, MM]));
  });

  it('keeps a leaf\'s own unit, and leaves a number that is no length alone', () => {
    const own: PrefNumber = { ...X, unit: { scale: 2 } };
    expect(prefLeafInUnitScopes(own, [INCHES, MM])).toBe(own);
    const plain: PrefNumber = { kind: 'number', name: 'N', description: 'n', default: 0 };
    expect(prefLeafInUnitScopes(plain, [INCHES, MM])).toBe(plain);
  });

  it('changes nothing with no scopes', () => {
    expect(prefLeafInUnitScopes(X, undefined)).toBe(X);
  });

  it('reaches the lengths inside an object leaf', () => {
    const stroke: PrefObject = {
      kind: 'object', name: 'Stroke', description: 's', default: {},
      children: { width: { ...X, name: 'Width' }, more: { name: '', members: { inset: { ...X, name: 'Inset' } } } },
    };
    const out = prefLeafInUnitScopes(stroke, [INCHES, MM]) as PrefObject;
    expect((out.children.width as PrefNumber).unit).toEqual(unitScopedPrefUnit([INCHES, MM]));
    const more = out.children.more as { members: Record<string, PrefLeaf> };
    expect((more.members.inset as PrefNumber).unit).toEqual(unitScopedPrefUnit([INCHES, MM]));
  });
  it('reaches the lengths a list, a map and a union hold', () => {
    const unit = unitScopedPrefUnit([INCHES, MM]);
    const dashes = { kind: 'list', name: 'Dashes', description: 'd', default: [], item: X } as PrefLeaf;
    expect(((prefLeafInUnitScopes(dashes, [INCHES, MM]) as { item: PrefNumber }).item).unit).toEqual(unit);
    const named = { kind: 'map', name: 'Named', description: 'n', default: {}, item: X } as PrefLeaf;
    expect(((prefLeafInUnitScopes(named, [INCHES, MM]) as { item: PrefNumber }).item).unit).toEqual(unit);
    const box: PrefObject = { kind: 'object', name: 'Box', description: 'b', default: {}, children: { inset: X } };
    const shape = { kind: 'union', name: 'Shape', description: 's', default: {}, tag: 'type', variants: { box } } as PrefLeaf;
    const out = prefLeafInUnitScopes(shape, [INCHES, MM]) as { variants: Record<string, PrefObject> };
    expect((out.variants.box!.children.inset as PrefNumber).unit).toEqual(unit);
    const plain = { kind: 'list', name: 'Counts', description: 'c', default: [], item: { ...X, measure: undefined } } as PrefLeaf;
    expect(prefLeafInUnitScopes(plain, [INCHES, MM])).toBe(plain);
  });
});

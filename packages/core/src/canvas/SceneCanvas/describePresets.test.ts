import { describe, it, expect } from 'vitest';
import { describePresets, isAtom } from './describePresets';
import type { SelectionChrome } from '../hitTargets/selectionChrome';

describe('isAtom', () => {
  it('counts a selectionChrome given as a class instance', () => {
    class Chrome {
      overlay(): never { throw new Error('unused'); }
      rotationBadgeOf(): null { return null; }
      affordances(): [] { return []; }
    }
    expect(isAtom({ id: 'chrome', selectionChrome: new Chrome() as unknown as SelectionChrome })).toBe(true);
  });

  it('does not count an empty layers record', () => {
    expect(isAtom({ id: 'bare', layers: {} })).toBe(false);
  });
});

describe('describePresets', () => {
  it('throws for two different presets sharing an id, as a canvas does', () => {
    expect(() => describePresets({ a: [{ id: 'p' }], b: [{ id: 'p', label: 'Other' }] })).toThrow(/two different presets have the id "p"/);
  });

  it('describes one preset reached from two packages once', () => {
    const p = { id: 'p' };
    expect(describePresets({ a: [p], b: [p] }).map((d) => d.id)).toEqual(['p']);
  });

  it('attributes an included preset to the package that lists it, though a later package includes it first', () => {
    const inner = { id: 'inner' };
    const outer = { id: 'outer', includes: [inner] };
    const out = describePresets({ editing: [outer], core: [inner] });
    expect(out.find((d) => d.id === 'inner')!.package).toBe('core');
  });
});

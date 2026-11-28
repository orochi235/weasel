import { describe, it, expect } from 'vitest';
import { isAtom } from './describePresets';
import type { SelectionChrome } from '../selectionChrome';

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

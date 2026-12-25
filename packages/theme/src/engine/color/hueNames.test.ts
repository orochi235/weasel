import { describe, expect, it } from 'vitest';
import { uniqueNames } from './hueNames';

describe('uniqueNames', () => {
  it('keeps a name a later anchor spells out from an earlier duplicate', () => {
    expect(uniqueNames([0, 0, 0], ['brand', 'brand', 'brand-2'])).toEqual(['brand', 'brand-3', 'brand-2']);
  });

  it('keeps a hue name off a name an anchor spells out', () => {
    expect(uniqueNames([275, 275, 0], ['blue', undefined, 'blue-2'])).toEqual(['blue', 'blue-3', 'blue-2']);
  });
});

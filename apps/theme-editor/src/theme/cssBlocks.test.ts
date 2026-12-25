import { describe, expect, it } from 'vitest';
import { nestedSelector } from './cssBlocks';

describe('nestedSelector', () => {
  const parent = ':is(.item)';

  it('makes a branch opening on a combinator relative to the parent, whether or not it also names &', () => {
    expect(nestedSelector('+ &', parent, true)).toBe(':is(.item) + :is(.item)');
    expect(nestedSelector('> .x', parent, true)).toBe(':is(.item) > .x');
    expect(nestedSelector('~ .x', ':root', false)).toBe(':root ~ .x');
  });

  it('makes a branch without & a descendant only inside a style rule', () => {
    expect(nestedSelector('.x, & .y', parent, true)).toBe(':is(.item) .x, :is(.item) .y');
    expect(nestedSelector('.x', ':where(:scope)', false)).toBe('.x');
  });

  it('counts an & nested in :is() or :not()', () => {
    expect(nestedSelector('.x:not(&)', parent, true)).toBe('.x:not(:is(.item))');
  });

  it('leaves an & inside a string, an attribute selector or an escape alone', () => {
    expect(nestedSelector('a[href*="a&b"]', ':is(.nav)', true)).toBe(':is(.nav) a[href*="a&b"]');
    expect(nestedSelector('[href*="a&b"]', ':root', false)).toBe('[href*="a&b"]');
    expect(nestedSelector('.a\\&b', parent, true)).toBe(':is(.item) .a\\&b');
  });

  it('splits only at top-level commas', () => {
    expect(nestedSelector(':is(.a, .b) &, [data-x="1,2"]', parent, true)).toBe(':is(.a, .b) :is(.item), :is(.item) [data-x="1,2"]');
  });
});

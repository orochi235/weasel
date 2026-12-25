import { describe, expect, it } from 'vitest';
import { substitute } from './useResolvedPadding';

const at = (props: Record<string, string>) => ({ getPropertyValue: (name: string) => props[name] ?? '' });

describe('substitute', () => {
  it("takes a set property's value", () => {
    expect(substitute('var(--chip-padding)', at({ '--chip-padding': ' 4px 8px ' }))).toBe('4px 8px');
  });

  it('follows a fallback that is itself one var()', () => {
    expect(substitute('var(--chip-padding, var(--spacing))', at({ '--spacing': '20px' }))).toBe('20px');
  });

  it('follows a nested fallback to a multi-part shorthand', () => {
    expect(substitute('var(--a, var(--b, 2px 6px))', at({}))).toBe('2px 6px');
    expect(substitute('var(--a, var(--b, var(--c)))', at({ '--c': '1px 2px 3px 4px' }))).toBe('1px 2px 3px 4px');
  });

  it('gives nothing for a chain with nothing set', () => {
    expect(substitute('var(--a, var(--b))', at({}))).toBe('');
  });

  it('stops at a fallback that is not one var()', () => {
    expect(substitute('var(--a, 3px var(--b))', at({ '--b': '9px' }))).toBe('3px var(--b)');
  });
});

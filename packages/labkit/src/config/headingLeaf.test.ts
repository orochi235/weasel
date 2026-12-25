import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { f } from './builder';
import { headingLeaf } from './headingLeaf';
import { resolveConfigSchema } from './resolve';

describe('headingLeaf', () => {
  let warn: MockInstance<typeof console.warn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('passes a custom-rendered mark for a later one with a built-in control', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        lit: f.boolean(false).label('Lit').heading(),
        on: f.boolean(true).label('On').heading(),
      }),
    );
    const found = headingLeaf(resolved, 'Pump', ['lit', 'on'], { lit: () => null });
    expect(found?.path).toBe('on');
    expect(warn.mock.calls.map(([m]) => m)).toEqual([
      '[labkit] lit is marked .heading(), but only a boolean or enum with a built-in control and no auto can sit in a heading; it stays a row.',
    ]);
  });

  it('warns of a fitting mark after the one that takes the heading', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        on: f.boolean(true).label('On').heading(),
        lit: f.boolean(false).label('Lit').heading(),
      }),
    );
    expect(headingLeaf(resolved, 'Pump', ['on', 'lit'])?.path).toBe('on');
    expect(warn.mock.calls[0][0]).toMatch(
      /lit is marked \.heading\(\), but on, marked before it, takes the heading/,
    );
  });
});

import { describe, expect, it, vi } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';
import type { ResolvedConfig } from './types';
import { isRowEnabled } from './visible';

/** A group switched by its own `on`, with a function condition beside that one, as a rule can leave it. */
function switched(fn: () => boolean): ResolvedConfig {
  const resolved = resolveConfigSchema(
    f.schema({
      listing: f
        .group({ on: f.boolean(false), dim: f.number(1) })
        .enableIf({ path: 'listing.on' })
        .section('View'),
    }),
  );
  return { ...resolved, enableIf: new Map([['listing', fn]]) };
}

describe('an enableIf function beside a condition', () => {
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('reads alike in a panel and its rail with the switch %s and the function %s', (on, answer) => {
    const resolved = switched(() => answer);
    const config = { listing: { on, dim: 1 } };
    const { disabledPaths } = sectionTree(resolved, config);
    for (const row of ['on', 'dim'])
      expect(isRowEnabled(resolved, `listing.${row}`, config), row).toBe(
        !disabledPaths.has(`view.listing.${row}`),
      );
    expect(isRowEnabled(resolved, 'listing.on', config)).toBe(true);
    expect(isRowEnabled(resolved, 'listing.dim', config)).toBe(on && answer);
  });

  it('asks only the functions on the way to the row', () => {
    const elsewhere = vi.fn(() => true);
    const resolved = switched(() => true);
    const both = {
      ...resolved,
      enableIf: new Map([...(resolved.enableIf ?? []), ['other', elsewhere]]),
    };
    isRowEnabled(both, 'listing.dim', { listing: { on: true, dim: 1 } });
    expect(elsewhere).not.toHaveBeenCalled();
  });
});

describe("an alias's enableIf function", () => {
  it('is not asked while the leaf it shows is hidden', () => {
    const lockOf = vi.fn((c: Record<string, unknown>) => {
      const selected = c.selected as { locked: boolean } | undefined;
      if (selected === undefined) throw new Error('read with nothing selected');
      return !selected.locked;
    });
    const resolved = resolveConfigSchema(
      f.schema({
        hasSelection: f.boolean(false),
        tint: f.color('#000000').showIf({ path: 'hasSelection', is: true }),
        shortcut: f.alias('tint').enableIf(lockOf),
      }),
    );
    const config = { hasSelection: false, tint: '#000000' };
    expect(() => isRowEnabled(resolved, 'shortcut', config)).not.toThrow();
    expect(() => sectionTree(resolved, config)).not.toThrow();
    expect(lockOf).not.toHaveBeenCalled();
    const picked = { hasSelection: true, tint: '#000000', selected: { locked: true } };
    expect(isRowEnabled(resolved, 'shortcut', picked)).toBe(false);
  });
});

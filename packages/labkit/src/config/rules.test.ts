import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { titleCase } from './rules';
import type { ConfigRule } from './types';

describe('titleCase', () => {
  it('splits camelCase at an accented capital as at a plain one', () => {
    expect(titleCase('duréeÉcoulée')).toBe('Durée écoulée');
    expect(titleCase('überGröße')).toBe('Über größe');
  });
});

describe('a list item a rule infers', () => {
  it('answers to the lab’s rules as an item the author built does', () => {
    const suffixed: ConfigRule = (ctx) => (ctx.leaf.kind === 'number' ? { suffix: 'px' } : null);
    const { children } = resolveConfigSchema(
      f.schema({ built: f.list([1], f.number(0)), inferred: f.value([1]) }),
      [suffixed],
    ).group;
    expect((children.built as { item: object }).item).toMatchObject({ suffix: 'px' });
    expect((children.inferred as { item: object }).item).toMatchObject({
      kind: 'number',
      suffix: 'px',
    });
  });
});

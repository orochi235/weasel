import type { PrefLeaf } from '@weasel-js/prefs';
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
    const suffixed: ConfigRule = (ctx) => (ctx.leaf.kind === 'number' ? { step: 5 } : null);
    const { children } = resolveConfigSchema(
      f.schema({ built: f.list([1], f.number(0)), inferred: f.value([1]) }),
      [suffixed],
    ).group;
    expect((children.built as { item: object }).item).toMatchObject({ step: 5 });
    expect((children.inferred as { item: object }).item).toMatchObject({
      kind: 'number',
      step: 5,
    });
  });
});

describe('a rule that supplies a list’s item', () => {
  const stringItem: PrefLeaf = { kind: 'string', name: '', description: '', default: '' };
  const atTags: ConfigRule = (ctx) => (ctx.path === 'tags' ? { item: stringItem } : null);
  const itemOf = (leaf: unknown) => (leaf as { item: Record<string, unknown> }).item;

  it('keyed on the list’s path, supplies it once rather than for its own item without end', () => {
    const { children } = resolveConfigSchema(f.schema({ tags: f.value([] as string[]) }), [
      atTags,
    ]).group;
    expect(itemOf(children.tags)).toMatchObject({ kind: 'string', default: '' });
    expect(itemOf(children.tags).item).toBeUndefined();
  });

  it('keyed on the path, ends on an item the author built', () => {
    const { children } = resolveConfigSchema(
      f.schema({ tags: f.list([] as string[], f.string('')) }),
      [atTags],
    ).group;
    expect(itemOf(children.tags)).toMatchObject({ kind: 'string' });
  });

  it('keyed on kind, giving a list item, ends with the inner list filled from its default', () => {
    const lists: ConfigRule = (ctx) =>
      ctx.leaf.kind === 'list' && !ctx.leaf.item
        ? { item: { kind: 'list', name: '', description: '', default: [] } as unknown as PrefLeaf }
        : null;
    const { children } = resolveConfigSchema(f.schema({ grid: f.list([]) }), [lists]).group;
    expect(itemOf(children.grid)).toMatchObject({ kind: 'list' });
    expect(itemOf(itemOf(children.grid))).toMatchObject({ kind: 'string', default: '' });
  });

  it('ends where two rules each supply one', () => {
    const numberItem: PrefLeaf = { kind: 'number', name: '', description: '', default: 0 };
    const alsoAtTags: ConfigRule = (ctx) => (ctx.path === 'tags' ? { item: numberItem } : null);
    const { children } = resolveConfigSchema(f.schema({ tags: f.value([] as string[]) }), [
      atTags,
      alsoAtTags,
    ]).group;
    expect(itemOf(children.tags)).toMatchObject({ kind: 'string' });
    expect(itemOf(itemOf(children.tags))).toMatchObject({ kind: 'number' });
    expect(itemOf(itemOf(children.tags)).item).toBeUndefined();
  });
});

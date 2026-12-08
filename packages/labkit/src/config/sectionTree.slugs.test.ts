import { isPrefLeaf, type PrefGroup } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';

const groupAt = (g: PrefGroup, key: string): PrefGroup => {
  const child = g.children[key];
  if (!child || isPrefLeaf(child)) throw new Error(`${key} is not a group`);
  return child;
};

describe('sectionTree slugs', () => {
  it('keeps a subsection titled with a number where its first member was', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        look: f.group({ mode: f.boolean(true), size: f.number(1).section('2') }).section('View'),
      }),
    );
    const { group } = sectionTree(resolved, { look: { mode: true, size: 1 } });
    expect(Object.keys(groupAt(groupAt(group, 'view'), 'look').children)).toEqual([
      'mode',
      'section-2',
    ]);
  });

  it('keeps a shown section’s slug while an earlier one sharing its base is hidden', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        on: f.boolean(true),
        a: f.number(1).section('Hold on').showIf((c) => c.on === true),
        b: f.number(2).section('Hold-on'),
      }),
    );
    const shown = sectionTree(resolved, { on: true, a: 1, b: 2 });
    const hidden = sectionTree(resolved, { on: false, a: 1, b: 2 });
    const slugOfB = (t: typeof shown) =>
      Object.keys(t.group.children).find((k) => t.pathAt(`${k}.b`) === 'b');
    expect(slugOfB(hidden)).toBe(slugOfB(shown));
  });
});

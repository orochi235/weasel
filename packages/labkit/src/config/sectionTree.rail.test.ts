import { isPrefLeaf, type PrefGroup } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';

const groupAt = (g: PrefGroup, key: string): PrefGroup => {
  const child = g.children[key];
  if (!child || isPrefLeaf(child)) throw new Error(`${key} is not a group`);
  return child;
};

describe('a group a root section names', () => {
  it('stays a rail page under its section, unless it says how it is drawn', () => {
    const resolved = resolveConfigSchema(
      f.schema({
        cards: f.group({ floor: f.number(1) }).section('View'),
        tabs: f
          .group({ cap: f.number(1) })
          .as('panel')
          .section('View'),
      }),
    );
    const view = groupAt(
      sectionTree(resolved, { cards: { floor: 1 }, tabs: { cap: 1 } }).group,
      'view',
    );
    expect(groupAt(view, 'cards').as).toBe('page');
    expect(groupAt(view, 'tabs').as).toBe('panel');
  });
});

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
        a: f
          .number(1)
          .section('Hold on')
          .showIf((c) => c.on === true),
        b: f.number(2).section('Hold-on'),
      }),
    );
    const shown = sectionTree(resolved, { on: true, a: 1, b: 2 });
    const hidden = sectionTree(resolved, { on: false, a: 1, b: 2 });
    const slugOfB = (t: typeof shown) =>
      Object.keys(t.group.children).find((k) =>
        Object.hasOwn((t.group.children[k] as PrefGroup).children ?? {}, 'b'),
      );
    expect(slugOfB(hidden)).toBe(slugOfB(shown));
  });
});

describe('an action in the rail', () => {
  it('runs as the panel runs it, told its config path, the config, and the writer', () => {
    const run = vi.fn(({ setConfig }: { setConfig: (path: string, value: unknown) => void }) =>
      setConfig('grid', false),
    );
    const resolved = resolveConfigSchema(
      f.schema({ grid: f.boolean(true).section('View'), hide: f.action(run).section('View') }),
    );
    const setConfig = vi.fn();
    const config = { grid: true };
    const { group } = sectionTree(resolved, config, false, setConfig);
    const hide = groupAt(group, 'view').children.hide as { run: (ctx: { path: string }) => void };
    hide.run({ path: 'view.hide' });
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ path: 'hide', config }));
    expect(setConfig).toHaveBeenCalledWith('grid', false);
  });
});

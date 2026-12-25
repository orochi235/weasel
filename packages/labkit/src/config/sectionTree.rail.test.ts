import { isPrefLeaf, type PrefActionContext, type PrefGroup } from '@weasel-js/prefs';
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
    const hide = groupAt(group, 'view').children.hide as unknown as {
      run: (ctx: PrefActionContext) => void;
    };
    hide.run({ path: 'view.hide', read: () => undefined, write: () => {} });
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ path: 'hide', config }));
    expect(setConfig).toHaveBeenCalledWith('grid', false);
  });
});

describe('a slug beside a path the rail leaves as it is', () => {
  const keysOf = (g: PrefGroup) => Object.keys(g.children);

  it('steps aside for an admitted selector, which keeps naming the selector', () => {
    const resolved = resolveConfigSchema(
      f
        .schema({
          mode: f.enum('a', ['a', 'b']).section('Document'),
          width: f.number(1).per('document').section('View'),
        })
        .admits('document'),
    );
    const tree = sectionTree(resolved, { mode: 'a', width: { $by: 'document', $in: { x: 2 } } });
    expect(keysOf(tree.group)).toEqual(['document-2', 'view']);
    expect(tree.pathAt('document-2.mode')).toBe('mode');
    const width = groupAt(tree.group, 'view').children.width as { scopes?: unknown };
    expect(width.scopes).toEqual([{ selector: 'document' }]);
    expect(tree.configValueFor({ $by: 'document', $in: { y: 3 } })).toEqual({
      $by: 'document',
      $in: { y: 3 },
    });
  });

  it('steps aside for the first step of a dotted admitted selector', () => {
    const resolved = resolveConfigSchema(
      f
        .schema({
          page: f.enum('a', ['a', 'b']).section('Document'),
          width: f.number(1).per('document.page').section('View'),
        })
        .admits('document.page'),
    );
    const tree = sectionTree(resolved, { page: 'a', width: 1 });
    expect(keysOf(tree.group)).toEqual(['document-2', 'view']);
    expect(tree.pathAt('document.page')).toBe('document.page');
  });

  it('steps aside for a path only `over` holds', () => {
    const over: PrefGroup = {
      name: 'Preferences',
      children: {
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true } as never,
      },
    };
    const resolved = resolveConfigSchema(
      f.schema({ jump: f.alias('grid').section('Grid') }, { over }),
    );
    const tree = sectionTree(resolved, {});
    expect(keysOf(tree.group)).toEqual(['grid-2']);
    expect((groupAt(tree.group, 'grid-2').children.jump as { of?: string }).of).toBe('grid');
  });

  it('steps aside in a nested section for a path under its group', () => {
    const resolved = resolveConfigSchema(
      f
        .schema({
          look: f
            .group({
              mode: f.boolean(true),
              size: f.number(1).per('look.document').section('Document'),
            })
            .section('View'),
        })
        .admits('look.document'),
    );
    const tree = sectionTree(resolved, { look: { mode: true, size: 1 } });
    expect(keysOf(groupAt(groupAt(tree.group, 'view'), 'look'))).toEqual(['mode', 'document-2']);
  });
});

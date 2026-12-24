import { checkPrefScopes, type PrefGroup, type PrefNumber, type PrefSection } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { sectionTree } from './sectionTree';

const childOf = (g: PrefGroup, key: string) =>
  g.children[key] as unknown as Record<string, unknown>;

describe('sectionTree names config paths as the rail draws them', () => {
  const resolved = resolveConfigSchema(
    f.schema({
      grid: f.boolean(true).section('View'),
      mode: f.enum('a', ['a', 'b']).section('View'),
      width: f.number(1).per('mode').section('View'),
      jump: f.alias('grid').section('Shortcuts'),
    }),
  );
  const tree = sectionTree(resolved, {
    grid: true,
    mode: 'a',
    width: { $by: 'mode', $in: { a: 2 } },
  });
  const view = tree.group.children.view as PrefGroup;

  it('points an alias at its target where the rail draws it', () => {
    expect(childOf(tree.group.children.shortcuts as PrefGroup, 'jump').of).toBe('view.grid');
  });

  it('keys a split value by its selector where the rail draws it, and back for a write', () => {
    expect(childOf(view, 'width').scopes).toEqual([{ selector: 'view.mode' }]);
    expect((tree.values.view as Record<string, unknown>).width).toEqual({
      $by: 'view.mode',
      $in: { a: 2 },
    });
    expect(tree.configValueFor({ $by: 'view.mode', $in: { b: 4 } })).toEqual({
      $by: 'mode',
      $in: { b: 4 },
    });
  });

  it('reads a bound’s paths where the rail draws them', () => {
    const section = {
      name: '',
      members: {
        dims: {
          name: 'Dims',
          members: {
            floor: { kind: 'number', name: 'Floor', description: '', default: 30 },
            span: {
              kind: 'number',
              name: 'Span',
              description: '',
              default: 50,
              minAt: (read: (path: string) => unknown) => read('floor') as number,
            },
          },
        },
      },
    } as unknown as PrefSection;
    const rail = sectionTree(resolveConfigSchema(f.prefs(section)), { floor: 30, span: 50 });
    const span = childOf(rail.group.children.dims as PrefGroup, 'span') as unknown as PrefNumber;
    const read = (path: string) => (path === 'dims.floor' ? 30 : undefined);
    expect(span.minAt?.(read)).toBe(30);
  });
});

describe('the rail’s root', () => {
  it('admits the selectors the schema admits, so a split by one still checks', () => {
    const resolved = resolveConfigSchema(
      f
        .schema({ width: f.number(1).per('document').section('View') })
        .admits('document'),
    );
    const { group } = sectionTree(resolved, { width: 1 });
    expect(group.admits).toEqual(['document']);
    expect(checkPrefScopes(group)).toEqual([]);
  });
});

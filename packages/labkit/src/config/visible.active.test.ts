import type { PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { resolveConfigSchema } from './resolve';
import { isRowActive } from './visible';

describe('isRowActive', () => {
  const resolved = resolveConfigSchema(
    f.prefs({
      name: 'Lab',
      members: {
        armed: { kind: 'boolean', name: 'Armed', description: '', default: false } as PrefLeaf,
        clear: {
          kind: 'action',
          name: 'Clear',
          description: '',
          default: undefined,
          run: () => {},
          activeIf: { path: 'armed' },
        } as PrefLeaf,
        plain: {
          kind: 'action',
          name: 'Plain',
          description: '',
          default: undefined,
          run: () => {},
        } as PrefLeaf,
      },
    }),
    [],
  );

  it("is whether an action's activeIf holds, and false for one with none", () => {
    expect(isRowActive(resolved, 'clear', { armed: true })).toBe(true);
    expect(isRowActive(resolved, 'clear', { armed: false })).toBe(false);
    expect(isRowActive(resolved, 'plain', { armed: true })).toBe(false);
    expect(isRowActive(resolved, 'armed', { armed: true })).toBe(false);
  });

  it("reads a test written from the action's group in that group", () => {
    const tools = {
      name: 'Tools',
      children: {
        armed: { kind: 'boolean', name: 'Armed', description: '', default: false } as PrefLeaf,
        fire: {
          kind: 'action',
          name: 'Fire',
          description: '',
          default: undefined,
          run: () => {},
          activeIf: { from: 'group', path: 'armed' },
        } as PrefLeaf,
      },
    };
    const withGroup = {
      group: { name: 'Lab', children: { tools } },
      sections: [],
      showIf: new Map(),
      renderers: {},
      dialogs: {},
    };
    expect(isRowActive(withGroup, 'tools.fire', { tools: { armed: true } })).toBe(true);
    expect(isRowActive(withGroup, 'tools.fire', { tools: { armed: false }, armed: true })).toBe(
      false,
    );
  });

  it('hands back a group-relative test a rule supplied read from the root', () => {
    const armedFrom = (ctx: { leaf: { kind?: string } }) =>
      ctx.leaf.kind === 'action'
        ? { activeIf: { from: 'group' as const, path: 'armed', is: true } }
        : null;
    const resolved = resolveConfigSchema(
      f.schema({ tools: f.group({ armed: f.boolean(false), fire: f.action(() => {}) }) }),
      [armedFrom],
    );
    const tools = resolved.group.children.tools as { children: Record<string, object> };
    expect(tools.children.fire).toMatchObject({ activeIf: { path: 'tools.armed', is: true } });
  });

  it("asks the schema drawn over for an alias's target action", () => {
    const over = {
      name: 'Preferences',
      children: {
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true } as PrefLeaf,
        snap: {
          kind: 'action',
          name: 'Snap',
          description: '',
          default: undefined,
          run: () => {},
          activeIf: { path: 'grid' },
        } as PrefLeaf,
      },
    };
    const aliased = resolveConfigSchema(f.schema({ shortcut: f.alias('snap') }, { over }));
    expect(isRowActive(aliased, 'snap', {}, over)).toBe(true);
    expect(isRowActive(aliased, 'snap', { grid: false }, over)).toBe(false);
  });
});

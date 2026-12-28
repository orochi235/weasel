/** Which rows a menu shows and enables, by the conditions over where they sit. */
import { describe, expect, it } from 'vitest';
import type { MenuEntry, MenuSubmenuEntry } from '@weasel-js/menu';
import { pref, type PrefBranchOptions, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';
import type { Action } from '../interactions/actions/action';

const actions: Action[] = [{ id: 'cut', label: 'Cut', invoker: { timing: 'immediate', run: () => {} } }];

function valued(initial: Record<string, unknown>): MenuSources {
  const store = new Map(Object.entries(initial));
  return {
    actions: () => actions, depsFor: () => undefined, trigger: () => true,
    values: (p) => store.get(p), onChange: (p, v) => { store.set(p, v); },
  };
}

const disabledOf = (es: readonly MenuEntry[]) => es.filter((e) => e.kind !== 'separator').map((e) => (e as { disabled?: boolean }).disabled ?? false);

describe('the schema root', () => {
  it('hides every row while its showIf fails, and disables them while its enableIf fails', () => {
    const rows = (opts: PrefBranchOptions<PrefGroup>) => resolveSchemaMenu(pref.group('', { cut: pref.action('cut') }, opts), valued({ on: false }));
    expect(rows({ showIf: { path: 'on', is: true } })).toEqual([]);
    expect(disabledOf(rows({ enableIf: { path: 'on', is: true } }))).toEqual([true]);
    expect(disabledOf(rows({}))).toEqual([false]);
  });
});

describe('an alias', () => {
  const alias = { kind: 'alias', name: '', description: '', default: undefined, of: 'tools.snap' } as const;
  const on = { path: 'on', is: true } as const;
  /** The alias's rows, its target's group taking `group`'s conditions and its target `leaf`'s. */
  const quick = (group: PrefBranchOptions<PrefGroup>, leaf: { showIf?: typeof on; enableIf?: typeof on } = {}) => {
    const schema = pref.group('', {
      tools: pref.group('Tools', { snap: pref.boolean('Snap', false, leaf) }, { as: 'menu', ...group }),
      quick: alias,
    });
    return resolveSchemaMenu(schema, valued({ on: false, 'tools.snap': false })).filter((e) => e.kind !== 'submenu');
  };

  it('is hidden and disabled as the leaf it shows is, by the leaf\'s conditions or its group\'s', () => {
    expect(quick({ showIf: on })).toEqual([]);
    expect(quick({}, { showIf: on })).toEqual([]);
    expect(disabledOf(quick({ enableIf: on }))).toEqual([true]);
    expect(disabledOf(quick({}, { enableIf: on }))).toEqual([true]);
    expect(disabledOf(quick({}))).toEqual([false]);
  });
});

describe('a list entry', () => {
  /** A store holding values whole at each top-level key, read at a dotted path. */
  const nested = (held: Record<string, unknown>): MenuSources => ({
    actions: () => actions, depsFor: () => undefined, trigger: () => true, onChange: () => {},
    values: (path) => path.split('.').reduce<unknown>(
      (cur, seg) => (cur !== null && typeof cur === 'object' ? new Map(Object.entries(cur)).get(seg) : undefined), held),
  });
  const entryRows = (item: PrefLeaf, held: Record<string, unknown>) => {
    const list = { kind: 'list', name: 'Caps', description: '', default: [], item } as unknown as PrefLeaf;
    const [sub] = resolveSchemaMenu(pref.group('', { caps: list }), nested(held)) as MenuSubmenuEntry[];
    return sub!.entries.filter((e) => e.kind !== 'separator' && !String(e.key).includes('/'));
  };

  it('is disabled while its item\'s enableIf fails', () => {
    const item = pref.number('Cap', 0, { enableIf: { path: 'on', is: true } });
    expect(disabledOf(entryRows(item, { on: false, caps: [1, 2] }))).toEqual([true, true]);
    expect(disabledOf(entryRows(item, { on: true, caps: [1, 2] }))).toEqual([false, false]);
  });

  it('keeps the field its item\'s enableIf reads enabled, as the switch that turns the rest on', () => {
    const item = {
      kind: 'object', name: 'Stop', description: '', default: { live: false, at: 0 },
      enableIf: { from: 'item', path: 'live', is: true },
      children: { live: pref.boolean('Live', false), at: pref.number('At', 0) },
    } as unknown as PrefLeaf;
    const [stop] = entryRows(item, { caps: [{ live: false, at: 0 }] }) as MenuSubmenuEntry[];
    expect(disabledOf(stop!.entries)).toEqual([false, true]);
  });
});

describe('sections', () => {
  it('give a submenu in each of two inline sections its own row key, keeping its values\' paths', () => {
    const section = (members: PrefGroup['children'], as?: 'menu') =>
      ({ name: 'S', members, ...(as ? { as } : {}) }) as unknown as PrefGroup;
    const schema = {
      name: '',
      children: {
        s1: section({ more: section({ a: pref.boolean('A', false) }, 'menu') }),
        s2: section({ more: section({ b: pref.boolean('B', false) }, 'menu') }),
      },
    } as unknown as PrefGroup;
    const subs = resolveSchemaMenu(schema, valued({ a: true, b: false })).filter((e) => e.kind === 'submenu') as MenuSubmenuEntry[];
    expect(subs.map((e) => e.key)).toEqual(['s1.more', 's2.more']);
    expect(subs.map((e) => e.entries[0]!.key)).toEqual(['a', 'b']);
  });
});

describe('an object leaf holding a switch', () => {
  /** A store holding values whole at each top-level key, read at a dotted path. */
  const nested = (held: Record<string, unknown>): MenuSources => ({
    actions: () => actions, depsFor: () => undefined, trigger: () => true, onChange: () => {},
    values: (path) => path.split('.').reduce<unknown>(
      (cur, seg) => (cur !== null && typeof cur === 'object' ? new Map(Object.entries(cur)).get(seg) : undefined), held),
  });
  const options = (own: Partial<PrefLeaf> = {}) => ({
    kind: 'object', name: 'Options', description: '', default: { enabled: false, opacity: 1 },
    children: { enabled: pref.boolean('Enabled', false), opacity: pref.number('Opacity', 1) }, ...own,
  }) as unknown as PrefLeaf;
  const fieldsOf = (schema: PrefGroup, held: Record<string, unknown>) => {
    const sub = resolveSchemaMenu(schema, nested(held)).find((e) => e.kind === 'submenu') as MenuSubmenuEntry;
    return disabledOf(sub.entries);
  };

  it('keeps only the field its group\'s enableIf reads enabled while that switch is off', () => {
    const schema = pref.group('', { options: options() }, { enableIf: { path: 'options.enabled', is: true } });
    expect(fieldsOf(schema, { options: { enabled: false, opacity: 1 } })).toEqual([false, true]);
    expect(fieldsOf(schema, { options: { enabled: true, opacity: 1 } })).toEqual([false, false]);
  });

  it('keeps the field its own enableIf reads enabled, as the switch that turns the rest on', () => {
    const schema = pref.group('', { options: options({ enableIf: { path: 'options.enabled', is: true } }) });
    expect(fieldsOf(schema, { options: { enabled: false, opacity: 1 } })).toEqual([false, true]);
  });

  describe('reached through an alias', () => {
    const alias = (own: object = {}) => ({ kind: 'alias', name: '', description: '', default: undefined, of: 'at.options', ...own }) as unknown as PrefLeaf;
    const held = (enabled: boolean) => ({ at: { options: { enabled, opacity: 1 } }, ok: false });
    const viaAlias = (leaf: PrefLeaf, group: PrefBranchOptions<PrefGroup> = {}, own: object = {}) =>
      pref.group('', { quick: alias(own), at: pref.group('', { options: leaf }, group) });

    it("keeps the switch the target's own enableIf reads live", () => {
      const leaf = options({ enableIf: { path: 'at.options.enabled', is: true } });
      expect(fieldsOf(viaAlias(leaf), held(false))).toEqual([false, true]);
      expect(fieldsOf(viaAlias(leaf), held(true))).toEqual([false, false]);
    });

    it("keeps the switch its target's group reads live, and the rest of the target disabled", () => {
      expect(fieldsOf(viaAlias(options(), { enableIf: { path: 'at.options.enabled', is: true } }), held(false))).toEqual([false, true]);
    });

    it("keeps a union's switch live", () => {
      const union = {
        kind: 'union', name: 'Options', description: '', tag: 'type', default: { type: 'a', enabled: false, opacity: 1 },
        enableIf: { path: 'at.options.enabled', is: true },
        variants: { a: { name: 'A', children: { enabled: pref.boolean('Enabled', false), opacity: pref.number('Opacity', 1) } } },
      } as unknown as PrefLeaf;
      const values = { at: { options: { type: 'a', enabled: false, opacity: 1 } } };
      expect(fieldsOf(viaAlias(union), values)).toEqual([true, false, true]);
    });

    it('disables every field while the alias itself is disabled', () => {
      const leaf = options({ enableIf: { path: 'at.options.enabled', is: true } });
      expect(fieldsOf(viaAlias(leaf, {}, { enableIf: { path: 'ok', is: true } }), held(false))).toEqual([true, true]);
    });
  });
});

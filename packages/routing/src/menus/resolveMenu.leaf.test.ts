/** What an `action` or `actions` leaf declares over the registered actions it names. */
import { describe, expect, it, vi } from 'vitest';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';
import { toIconRef } from '@weasel-js/icons';
import type { Action } from '../interactions/actions/action';

const immediate = { timing: 'immediate' as const, run: () => {} };
const settings: Action['settings'] = {
  schema: { name: 'Tune', children: { n: { kind: 'number', name: 'N', description: '', default: 0, control: 'input' } } },
  read: () => ({ values: { n: 0 } }),
};
const actions: Action[] = [
  { id: 'tune', label: 'Tune', icon: toIconRef('test:generic')!, invoker: immediate, settings },
  { id: 'flip', label: 'Flip', icon: toIconRef('test:generic')!, invoker: immediate, variants: [
    { key: 'h', label: 'Across', icon: toIconRef('test:h')!, params: { axis: 'h' } }, { key: 'v', label: 'Down', params: { axis: 'v' } },
  ] },
  { id: 'snap', label: 'Snap', invoker: immediate, active: () => true },
  { id: 'a', label: 'A', group: 'g', invoker: immediate },
  { id: 'b', label: 'B', group: 'g', invoker: immediate },
  { id: 'c', label: 'C', group: 'g', invoker: immediate },
  { id: 'cut', label: 'Cut', invoker: immediate, defaultBinding: { kind: 'key', key: 'x', mods: { mod: true } } },
];
const sources = (extra: Partial<MenuSources> = {}): MenuSources =>
  ({ actions: () => actions, depsFor: () => ({}), trigger: () => true, ...extra });
const rows = (children: Record<string, PrefLeaf>, src = sources()) => resolveSchemaMenu({ name: '', children }, src);

describe('an action leaf', () => {
  it('shows its own shortcut label over the action\'s', () => {
    expect(rows({ cut: pref.action('cut', { shortcut: 'F5' }) })[0]).toMatchObject({ shortcut: 'F5' });
  });

  it('shows its own icon over the action\'s, on a settings submenu too', () => {
    const icon = toIconRef('test:here')!;
    expect(rows({ cut: pref.action('cut', { icon }) })[0]).toMatchObject({ icon });
    expect(rows({ tune: pref.action('tune', { icon }) })[0]).toMatchObject({ kind: 'submenu', icon });
  });

  it('is checked while its activeIf holds, and by the action\'s own state without one', () => {
    const src = sources({ values: (p) => (p === 'on' ? true : undefined), onChange: () => {} });
    const on = pref.action('cut', { activeIf: { path: 'on', is: true } });
    const off = pref.action('cut', { activeIf: { path: 'on', is: false } });
    expect(rows({ on, off }, src).map((r) => (r as { checked?: boolean }).checked)).toEqual([true, false]);
    expect(rows({ snap: pref.action('snap') }, src)[0]).toMatchObject({ checked: true });
    expect(rows({ snap: pref.action('snap', { activeIf: { path: 'on', is: false } }) }, src)[0]).toMatchObject({ checked: false });
  });
});

describe('what an action leaf says over its action', () => {
  const icon = toIconRef('test:here')!;
  const said = { icon, shortcut: 'F5', access: 'q', grade: 'danger', activeIf: { path: 'on', is: true } } as const;
  const src = sources({ values: (p) => (p === 'on' ? true : undefined), onChange: () => {} });

  it.each([
    ['one item', 'cut', [{ kind: 'item', icon, shortcut: 'F5', access: 'q', grade: 'danger', checked: true }]],
    ['a settings submenu', 'tune', [{ kind: 'submenu', icon, shortcut: 'F5', access: 'q', grade: 'danger' }]],
    ['a row per variant', 'flip', [
      { kind: 'item', icon: toIconRef('test:h')!, grade: 'danger', checked: true },
      { kind: 'item', icon: toIconRef('test:generic')!, grade: 'danger', checked: true },
    ]],
  ])('reaches %s', (_, action, expected) => {
    const drawn = rows({ row: pref.action(action, said) }, src).map((row) => {
      const { key: _k, label: _l, run: _r, disabled: _d, entries: _e, ...shown } = row as unknown as Record<string, unknown>;
      return shown;
    });
    expect(drawn).toEqual(expected);
  });
});

describe('an actions leaf', () => {
  it('lists the actions its order names first, in that order, and the rest after in registry order', () => {
    const labels = (order?: string[]) => rows({ g: pref.actions('g', order ? { order } : {}) }).map((r) => (r as { label: string }).label);
    expect(labels()).toEqual(['A', 'B', 'C']);
    expect(labels(['c', 'a'])).toEqual(['C', 'A', 'B']);
  });
});

describe('a row naming both an action and a variant', () => {
  it('warns once per name, keeping only the latest names so dynamic ones do not pile up', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const clash = (n: number): Action[] => [
        { id: `o${n}`, label: 'O', invoker: immediate, variants: [{ key: 'v', label: 'V', params: {} }] },
        { id: `o${n}:v`, label: 'X', invoker: immediate },
      ];
      const resolve = (n: number) => resolveSchemaMenu({ name: '', children: { r: pref.action(`o${n}:v`) } }, sources({ actions: () => clash(n) }));
      resolve(0);
      resolve(0);
      expect(warn).toHaveBeenCalledTimes(1);
      for (let n = 1; n <= 256; n++) resolve(n);
      warn.mockClear();
      resolve(0);
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }
  });
});

it('gives an action and another action\'s variant of the same key rows of their own keys', () => {
  const actions = [
    { id: 'new', label: 'New', group: 'file', invoker: immediate, variants: [{ key: 'a4', label: 'A4', params: {} }] },
    { id: 'new:a4', label: 'Other', group: 'file', invoker: immediate },
    { id: 'new/a4', label: 'Slashed', group: 'file', invoker: immediate },
  ];
  const schema = { name: '', children: { file: { kind: 'actions', name: '', description: '', default: undefined, group: 'file' } } } as unknown as PrefGroup;
  const rows = resolveSchemaMenu(schema, { actions: () => actions, depsFor: () => undefined, trigger: () => true });
  expect(new Set(rows.map((r) => r.key)).size).toBe(3);
});

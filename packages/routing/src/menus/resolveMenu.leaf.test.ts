/** What an `action` or `actions` leaf declares over the registered actions it names. */
import { describe, expect, it } from 'vitest';
import { pref, type PrefLeaf } from '@weasel-js/prefs-schema';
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
    expect(rows({ cut: pref.action('cut') }, src)[0]).toMatchObject({ checked: false });
  });
});

describe('an actions leaf', () => {
  it('lists the actions its order names first, in that order, and the rest after in registry order', () => {
    const labels = (order?: string[]) => rows({ g: pref.actions('g', order ? { order } : {}) }).map((r) => (r as { label: string }).label);
    expect(labels()).toEqual(['A', 'B', 'C']);
    expect(labels(['c', 'a'])).toEqual(['C', 'A', 'B']);
  });
});

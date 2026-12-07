/** What an `action` or `actions` leaf declares over the registered actions it names. */
import { describe, expect, it } from 'vitest';
import { pref, type PrefLeaf } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';
import type { Action } from '../interactions/actions/action';

const immediate = { timing: 'immediate' as const, run: () => {} };
const actions: Action[] = [
  { id: 'cut', label: 'Cut', invoker: immediate, defaultBinding: { kind: 'key', key: 'x', mods: { mod: true } } },
];
const sources = (extra: Partial<MenuSources> = {}): MenuSources =>
  ({ actions: () => actions, depsFor: () => undefined, trigger: () => true, ...extra });
const rows = (children: Record<string, PrefLeaf>, src = sources()) => resolveSchemaMenu({ name: '', children }, src);

describe('an action leaf', () => {
  it('shows its own shortcut label over the action\'s', () => {
    expect(rows({ cut: pref.action('cut', { shortcut: 'F5' }) })[0]).toMatchObject({ shortcut: 'F5' });
  });
});

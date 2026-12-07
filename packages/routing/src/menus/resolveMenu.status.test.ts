/** Which rows a menu shows and enables, by the conditions over where they sit. */
import { describe, expect, it } from 'vitest';
import type { MenuEntry } from '@weasel-js/menu';
import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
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
    const rows = (opts: Partial<PrefGroup>) => resolveSchemaMenu(pref.group('', { cut: pref.action('cut') }, opts), valued({ on: false }));
    expect(rows({ showIf: { path: 'on', is: true } })).toEqual([]);
    expect(disabledOf(rows({ enableIf: { path: 'on', is: true } }))).toEqual([true]);
    expect(disabledOf(rows({}))).toEqual([false]);
  });
});

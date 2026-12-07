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

describe('an alias', () => {
  const alias = { kind: 'alias', name: '', description: '', default: undefined, of: 'tools.snap' } as const;
  const on = { path: 'on', is: true } as const;
  /** The alias's rows, its target's group taking `group`'s conditions and its target `leaf`'s. */
  const quick = (group: Partial<PrefGroup>, leaf: { showIf?: typeof on; enableIf?: typeof on } = {}) => {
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

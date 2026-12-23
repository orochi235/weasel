/** A row can outlive the place it writes to, which something else replaced while the menu stood open. */
import { describe, expect, it, vi } from 'vitest';
import type { MenuEntry } from '@weasel-js/menu';
import { pref, type PrefLeaf } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu } from './resolveMenu';

const leaf = (l: object) => ({ name: 'V', description: '', ...l }) as unknown as PrefLeaf;
const size = pref.number('Size', 0);

/** The one value row of `kind` in the menu of `at`, opened holding `value`, and what is held. */
function opened(at: PrefLeaf, value: unknown, kind: MenuEntry['kind'] = 'number') {
  const held: { at: unknown } = { at: value };
  const onChange = vi.fn((_path: string, v: unknown) => { held.at = v; });
  const values = (path: string) => path.split('.').reduce<unknown>(
    (cur, seg) => (cur !== null && typeof cur === 'object' ? new Map(Object.entries(cur)).get(seg) : undefined), held);
  const flat = (es: readonly MenuEntry[]): MenuEntry[] => es.flatMap((e) => (e.kind === 'submenu' ? flat(e.entries) : [e]));
  const rows = flat(resolveSchemaMenu({ name: '', children: { at } }, {
    actions: () => [], depsFor: () => undefined, trigger: () => true, values, onChange,
  }));
  const row = rows.filter((e) => e.kind === kind).at(-1) as { set(v: unknown): void };
  return { held, onChange, row };
}

const shape = leaf({
  kind: 'union', tag: 'type', default: { type: 'dot', size: 1 },
  variants: { dot: { name: 'Dot', children: { size } }, bar: { name: 'Bar', children: { size } } },
});

describe('a write from a row whose place is gone', () => {
  it.each([
    ['a field of a variant the union no longer holds', shape, { type: 'dot', size: 1 }, { type: 'bar', size: 9 }],
    ['a list entry past its end', leaf({ kind: 'list', default: [], item: size }), [1, 2], [1]],
    ['a map entry since removed', leaf({ kind: 'map', default: {}, item: size }), { a: 1 }, {}],
  ])('is dropped: %s', (_, at, before, after) => {
    const { held, onChange, row } = opened(at, before);
    held.at = after;
    row.set(5);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is dropped: a color over a paint since made a gradient', () => {
    const { held, onChange, row } = opened(leaf({ kind: 'paint', default: null }), { kind: 'solid', color: '#ff0000' }, 'color');
    held.at = { kind: 'linear', stops: [] };
    row.set('#00ff00');
    expect(onChange).not.toHaveBeenCalled();
    held.at = null;
    row.set('#00ff00');
    expect(onChange).toHaveBeenLastCalledWith('at', { color: '#00ff00' });
  });

  it('still lands where the place stands, over the newer value beside it', () => {
    const { held, onChange, row } = opened(shape, { type: 'dot', size: 1 });
    held.at = { type: 'dot', size: 3, note: 'new' };
    row.set(5);
    expect(onChange).toHaveBeenLastCalledWith('at', { type: 'dot', size: 5, note: 'new' });
  });
});

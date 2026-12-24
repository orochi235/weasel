/** The switch a condition reads stays live wherever it sits, and nothing beside it does. */
import { describe, expect, it } from 'vitest';
import type { MenuEntry } from '@weasel-js/menu';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu } from './resolveMenu';

const leaf = (l: object) => ({ name: 'V', description: '', ...l }) as unknown as PrefLeaf;
const on = pref.boolean('On', false);
const size = pref.number('Size', 0);
const whileOn = (path: string) => ({ enableIf: { path, is: true } });

/** The keys of the rows that take input in the menu of `children`, holding `held`. */
function live(children: PrefGroup['children'], held: Record<string, unknown>, root: Partial<PrefGroup> = {}): string[] {
  const values = (path: string) => path.split('.').reduce<unknown>(
    (cur, seg) => (cur !== null && typeof cur === 'object' ? new Map(Object.entries(cur)).get(seg) : undefined), held);
  const flat = (es: readonly MenuEntry[]): MenuEntry[] => es.flatMap((e) => (e.kind === 'submenu' ? flat(e.entries) : [e]));
  return flat(resolveSchemaMenu({ name: '', children, ...root }, {
    actions: () => [], depsFor: () => undefined, trigger: () => true, values, onChange: () => {},
  })).filter((e) => e.kind !== 'separator' && !e.disabled).map((e) => e.key);
}

const fields = leaf({ kind: 'object', default: {}, children: { on, size } });
const union = (own: object = {}, variant: object = {}) => leaf({
  kind: 'union', tag: 'type', default: { type: 'dot' }, ...own,
  variants: { dot: { name: 'Dot', children: { on, size }, ...variant }, bar: { name: 'Bar', children: {} } },
});
const dot = { type: 'dot', on: false, size: 1 };

describe('a switch in a disabled leaf', () => {
  it('is live in the one entry of a list or a map whose own condition reads it', () => {
    const rows = [{ on: false, size: 1 }, { on: false, size: 2 }];
    expect(live({ rows: leaf({ kind: 'list', default: [], item: fields, ...whileOn('rows.0.on') }) }, { rows })).toEqual(['rows.0.on']);
    expect(live({ by: leaf({ kind: 'map', default: {}, item: fields, ...whileOn('by.a.on') }) }, { by: { a: rows[0], b: rows[1] } }))
      .toEqual(['by.a.on']);
  });

  it('is live in a section of an object', () => {
    const settings = leaf({ kind: 'object', default: {}, ...whileOn('settings.on'), children: { more: pref.section('More', { on, size }) } });
    expect(live({ settings }, { settings: { on: false, size: 1 } })).toEqual(['settings.on']);
  });

  it('leaves the variants beside it disabled, unless the condition reads which variant is held', () => {
    expect(live({ fill: union() }, { fill: dot }, whileOn('fill.on'))).toEqual(['fill.on']);
    expect(live({ fill: union() }, { fill: dot }, { enableIf: { path: 'fill.type', is: 'bar' } })).toEqual(['fill/dot', 'fill/bar']);
  });

  it('stays disabled under a readout', () => {
    expect(live({ at: leaf({ ...fields, readout: true, ...whileOn('at.on') }) }, { at: { on: false } })).toEqual([]);
    expect(live({ fill: union({ readout: true, ...whileOn('fill.on') }) }, { fill: dot })).toEqual([]);
  });
});

it("disables a variant's fields while the variant's own condition fails", () => {
  expect(live({ fill: union({}, { enableIf: { path: 'free', is: true } }) }, { fill: dot, free: false })).toEqual(['fill/dot', 'fill/bar']);
});

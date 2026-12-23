import { describe, expect, it } from 'vitest';
import { pref, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs-schema';
import { mergedMenuSchema, mergeMenuDefs, pickMenu } from './pickMenu';
import { resolveMenu, type MenuSources } from './resolveMenu';
import type { MenuDef, MergedMenuDef } from './types';
import type { Action } from '../interactions/actions/action';

const one = (id: string) => pref.group('', { [id]: pref.action(id) });
const sel: MenuDef = { id: 'sel', when: { bodyTarget: ['selected-body'] }, menu: one('cut') };
const text: MenuDef = { id: 'text', when: { bodyTarget: 'selected-body', bodyKind: 'text' }, menu: one('editText') };
const empty: MenuDef = { id: 'canvas', when: { bodyTarget: 'empty' }, menu: one('paste') };
const chrome: MenuDef = { id: 'row', menu: one('delete') };

describe('pickMenu', () => {
  it('takes the first def whose when matches', () => {
    expect(pickMenu([text, sel, empty], { bodyTarget: 'selected-body', bodyKind: 'text' })?.id).toBe('text');
    expect(pickMenu([text, sel, empty], { bodyTarget: 'selected-body', bodyKind: 'rect' })?.id).toBe('sel');
    expect(pickMenu([text, sel, empty], { bodyTarget: 'empty' })?.id).toBe('canvas');
  });
  it('never picks a def with no when', () => {
    expect(pickMenu([chrome], { bodyTarget: 'empty' })).toBeUndefined();
  });
});

describe('mergeMenuDefs', () => {
  const immediate = { timing: 'immediate' as const, run: () => {} };
  const actions: Action[] = ['cut', 'toolA', 'toolB'].map((id) => ({ id, label: id, invoker: immediate }));
  const src: MenuSources = { actions: () => actions, depsFor: () => undefined, trigger: () => true };
  const labels = (def: MergedMenuDef, over = src) => resolveMenu(def, over).map((e) => (e.kind === 'item' ? e.label : e.kind));

  it('joins same-id defs in contribution order, ambient before the active tool, with a separator between', () => {
    const tool: MenuDef = { id: 'sel', menu: pref.group('', { toolA: pref.action('toolA'), toolB: pref.action('toolB') }) };
    const merged = mergeMenuDefs([{ def: tool, owner: 'pen' }, { def: sel, owner: null }], 'pen');
    expect(merged).toHaveLength(1);
    expect(merged[0]!.when).toEqual(sel.when);
    expect(labels(merged[0]!)).toEqual(['cut', 'separator', 'toolA', 'toolB']);
  });
  it('throws on a key two contributions to one menu both declare, naming both', () => {
    const snap = pref.group('', { snap: pref.boolean('Snap', false) });
    const tool: MenuDef = { id: 'sel', menu: snap };
    expect(() => mergeMenuDefs([{ def: { id: 'sel', menu: snap }, owner: null }, { def: tool, owner: 'pen' }], 'pen'))
      .toThrow(/menu "sel" has key "snap" from both an ambient contribution and tool "pen"/);
  });
  it("puts a separator past every key the menu's contributions author, leaving each child where it was put", () => {
    const again: MenuDef = { id: 'sel', menu: pref.group('', { '~sep1': pref.action('toolB'), toolA: pref.action('toolA') }) };
    const merged = mergeMenuDefs([{ def: sel, owner: null }, { def: again, owner: null }], null);
    const children = mergedMenuSchema(merged[0]!).children;
    expect(Object.keys(children)).toEqual(['cut', '~sep2', '~sep1', 'toolA']);
    expect(children['~sep1']).toBe(again.menu.children['~sep1']);
    expect(Object.keys(sel.menu.children)).toEqual(['cut']);
  });

  it("takes the first `when` among an id's defs, even from a later def", () => {
    const ambient: MenuDef = { id: 'sel', menu: one('cut') };
    const tool: MenuDef = { id: 'sel', when: { bodyTarget: 'unselected-body' }, menu: one('toolA') };
    const merged = mergeMenuDefs([{ def: ambient, owner: null }, { def: tool, owner: 'pen' }], 'pen');
    expect(merged[0]!.when).toEqual(tool.when);
    expect(mergeMenuDefs([{ def: ambient, owner: null }, { def: tool, owner: 'pen' }], null)[0]!.when).toBeUndefined();
  });

  it('drops a tool def while another tool is active', () => {
    const tool: MenuDef = { id: 'sel', menu: one('toolA') };
    expect(labels(mergeMenuDefs([{ def: sel, owner: null }, { def: tool, owner: 'pen' }], 'select')[0]!)).toEqual(['cut']);
  });

  describe('of contributions with root conditions', () => {
    const under = (path: string, menu: PrefGroup): PrefGroup => ({ ...menu, showIf: { path, is: true } });
    const merge = (...menus: PrefGroup[]) =>
      mergeMenuDefs(menus.map((menu) => ({ def: { id: 'sel', menu }, owner: null })), null)[0]!;
    const holding = (values: Record<string, unknown>): MenuSources => ({ ...src, values: (p) => values[p], onChange: () => {} });

    it('hides a contribution by its own conditions alone, leaving no stray separator', () => {
      const first = merge(under('on', one('cut')), one('toolA'));
      const second = merge(one('cut'), under('on', one('toolA')), one('toolB'));
      expect(labels(first, holding({ on: false }))).toEqual(['toolA']);
      expect(labels(first, holding({ on: true }))).toEqual(['cut', 'separator', 'toolA']);
      expect(labels(second, holding({ on: false }))).toEqual(['cut', 'separator', 'toolB']);
    });

    it("disables a contribution's own rows alone, and spares the switch its condition reads", () => {
      const switched: PrefGroup = {
        ...pref.group('', { on: pref.boolean('On', false), toolA: pref.action('toolA') }), enableIf: { path: 'on', is: true },
      };
      const off = resolveMenu(merge(switched, one('cut')), holding({ on: false }));
      expect(off.flatMap((e) => (e.kind === 'item' ? [[e.label, e.disabled]] : [])))
        .toEqual([['On', false], ['toolA', true], ['cut', false]]);
    });

    it("draws an alias to another contribution's leaf under that contribution's conditions", () => {
      const menu = merge({ name: '', children: { also: { kind: 'alias', name: '', description: '', default: undefined, of: 'snap' } as PrefLeaf } }, under('on', pref.group('', { snap: pref.boolean('Snap', false) })));
      expect(labels(menu, holding({ on: true }))).toEqual(['Snap', 'separator', 'Snap']);
      expect(labels(menu, holding({ on: false }))).toEqual([]);
    });
  });
});

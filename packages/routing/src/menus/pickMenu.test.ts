import { describe, expect, it } from 'vitest';
import { pref } from '@weasel-js/prefs-schema';
import { mergeMenuDefs, pickMenu } from './pickMenu';
import { resolveMenu, type MenuSources } from './resolveMenu';
import type { MenuDef } from './types';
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
  const labels = (def: MenuDef) => resolveMenu(def, src).map((e) => (e.kind === 'item' ? e.label : e.kind));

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
    const children = merged[0]!.menu.children;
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
});

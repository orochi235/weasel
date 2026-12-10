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
  it('keeps a key two contributions share, under a new one, without touching the originals', () => {
    const again: MenuDef = { id: 'sel', menu: one('cut') };
    const merged = mergeMenuDefs([{ def: sel, owner: null }, { def: again, owner: null }], null);
    expect(labels(merged[0]!)).toEqual(['cut', 'separator', 'cut']);
    expect(new Set(resolveMenu(merged[0]!, src).map((e) => e.key)).size).toBe(3);
    expect(Object.keys(sel.menu.children)).toEqual(['cut']);
  });
  it('renames a shared key past a key already spelled as its renamed form', () => {
    const first: MenuDef = { id: 'sel', menu: pref.group('', { cut: pref.action('cut'), 'cut~1': pref.action('toolA') }) };
    const again: MenuDef = { id: 'sel', menu: pref.group('', { cut: pref.action('toolB') }) };
    const merged = mergeMenuDefs([{ def: first, owner: null }, { def: again, owner: null }], null);
    expect(labels(merged[0]!)).toEqual(['cut', 'toolA', 'separator', 'toolB']);
  });
  it("keeps a contribution's own keys where it put them, out of reach of a separator or a renamed key", () => {
    const again: MenuDef = { id: 'sel', menu: pref.group('', { cut: pref.action('toolA'), '~sep1': pref.action('toolB'), 'cut~1': pref.action('cut') }) };
    const merged = mergeMenuDefs([{ def: sel, owner: null }, { def: again, owner: null }], null);
    const children = merged[0]!.menu.children;
    expect(children['~sep1']).toBe(again.menu.children['~sep1']);
    expect(children['cut~1']).toBe(again.menu.children['cut~1']);
    expect(Object.keys(children)).toHaveLength(5);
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

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type PrefGroup, type PrefLeaf, PREF_ELSE } from '@weasel-js/prefs-schema';
import { openPrefs, openPrefsSync } from './open';
import { lateStorage, testStorage } from './openLayers.fixture';
import { usePrefsState } from './react';
import type { PrefsScopeOptions } from './react';
import type { PrefsStore } from './store';
import { MODE, number, WHERE } from './store.notices.fixture';
import { emptyRecord } from './stamp';
import { at } from './store.origin.fixture';

const where = ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ $by: 'where', $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
const mode = ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ ...where($in, ...rest), $by: 'mode' });
const scoped = (...by: string[]): PrefLeaf => number({ scopes: by.map((selector) => ({ selector })) });
const group = (children: Record<string, PrefLeaf>): PrefGroup => ({ name: 'G', admits: ['where'], children });

type Records = Record<string, unknown>;
/** `project` over `user` over `shipped`, which is fixed. Any may lock; `user` is the one written to. */
const make = (schema: PrefGroup, held: { project?: Records; user?: Records; shipped?: Records } = {}) => {
  const kept = { project: testStorage(held.project), user: testStorage(held.user) };
  const store = openPrefsSync(schema, {
    layers: [
      { name: 'project', label: 'Project', canLock: true, storage: kept.project.storage },
      { name: 'user', label: 'User', canLock: true, storage: kept.user.storage },
      { name: 'shipped', label: 'Shipped', canLock: true, values: held.shipped ?? {} },
    ],
    writes: 'user', lineage: WHERE,
  }) as PrefsStore<PrefGroup>;
  return { store, kept };
};
const bind = (store: PrefsStore<PrefGroup>, options: { layer?: string; scope?: PrefsScopeOptions } = {}) => {
  const hook = renderHook((given: typeof options) => usePrefsState(store, given), { initialProps: options });
  const form = () => hook.result.current.form;
  return { ...hook, form, row: (path = 'n') => form().layer!.rows.get(path), scopeRow: (path = 'n') => form().scope!.rows.get(path) };
};
const N = group({ n: number() });

afterEach(() => vi.restoreAllMocks());

describe('a form bound to one layer', () => {
  it("a layer's binding reads and writes that layer alone", async () => {
    const { store, kept } = make(N, { project: { n: 3 }, user: { n: 4 }, shipped: { n: 2 } });
    const { form } = bind(store);
    expect([form().layer!.name, form().layer!.label, form().values.n]).toEqual(['user', 'User', 4]);
    act(() => form().onChange('n', 5));
    expect([form().values.n, store.get('n')]).toEqual([5, 3]);
    act(() => form().onReset('n'));
    expect([form().values.n, form().isAtReset('n'), store.get('n')]).toEqual([2, true, 3]);
    await store.flush();
    expect([kept.project.held('n'), kept.user.held('n')]).toEqual([3, undefined]);
  });

  it('leaves the rest of what the hook returns to the whole store', () => {
    const { store } = make(N, { project: { n: 3 }, user: { n: 4 } });
    const { result } = bind(store);
    expect([result.current.values, result.current.form.values]).toEqual([{ n: 3 }, { n: 4 }]);
  });

  it('auto and scopes are what the layer reads, and its toggle writes there', () => {
    const { store } = make(group({ n: scoped('where'), a: number({ auto: { value: 7 } }) }), { project: { a: 1, n: where({ x: 1 }) }, user: { n: where({ y: 2 }) } });
    const { form } = bind(store);
    expect(form().scopes.get('n')).toEqual(where({ y: 2 }));
    act(() => form().onAutoChange('a', true));
    expect([form().auto.has('a'), form().values.a, store.isAuto('a')]).toEqual([true, 7, false]);
  });

  it('layer rows say own, from, afterReset, and over', () => {
    const { store } = make(group({ mine: number(), behind: number(), hidden: number(), same: number(), none: number() }), {
      project: { hidden: 3, same: 4 }, user: { mine: 4, hidden: 4, same: 4 }, shipped: { mine: 2, behind: 2 },
    });
    const { row } = bind(store);
    expect(row('mine')).toEqual({ own: true, afterReset: { value: 2, from: { layer: 'shipped', label: 'Shipped' } } });
    expect(row('behind')).toEqual({ own: false, from: { layer: 'shipped', label: 'Shipped' } });
    expect(row('hidden')).toEqual({ own: true, afterReset: { value: 0 }, over: { layer: 'project', label: 'Project', value: 3 } });
    expect(row('same')).toEqual({ own: true, afterReset: { value: 0 } });
    expect(row('none')).toEqual({ own: false });
  });

  it('names a nearer layer that pins a leaf the form reads as auto', () => {
    const { store } = make(group({ a: number({ auto: { value: 7 } }) }), { project: { a: 1 } });
    act(() => store.setAuto('a', true));
    expect(bind(store).row('a')!.over).toEqual({ layer: 'project', label: 'Project', value: 1 });
  });

  it('held names the lock', () => {
    const { store } = make(group({ n: number(), m: number() }), { project: { n: 3 }, user: { n: 4, m: 5 }, shipped: { m: 2 } });
    act(() => store.lock('n', { layer: 'project' }));
    const { form, row, rerender } = bind(store);
    expect([form().values.n, row()]).toEqual([3, { own: false, from: { layer: 'project', label: 'Project' }, held: { why: 'locked', by: 'project', label: 'Project', nearer: true } }]);
    act(() => { store.unlock('n', { layer: 'project' }); store.lock('m', { layer: 'user' }); });
    expect([form().values.n, row()!.held]).toEqual([4, undefined]);
    rerender({ layer: 'project' });
    expect([form().values.m, row('m')]).toEqual([5, { own: false, from: { layer: 'user', label: 'User' }, held: { why: 'locked', by: 'user', label: 'User' } }]);
    rerender({ layer: 'shipped' });
    expect([form().values, row()]).toEqual([{ n: 0, m: 5 }, { own: false, over: { layer: 'project', label: 'Project', value: 3 }, held: { why: 'readOnly' } }]);
    act(() => form().onReset(''));
    expect([store.get('m'), form().isAtReset('')]).toEqual([5, true]);
  });

  it('has a row for a leaf the layer may not hold, held for that', () => {
    const { store } = make(group({ n: number({ layers: ['project'] }) }), { project: { n: 3 } });
    expect(bind(store).row()).toEqual({ own: false, over: { layer: 'project', label: 'Project', value: 3 }, held: { why: 'layer' } });
  });

  it('scope and layer together', () => {
    const { store } = make(group({ n: scoped('where') }), { project: { n: where({ ui: 9 }) }, shipped: { n: 2 } });
    const { form, row, scopeRow } = bind(store, { layer: 'user', scope: { selector: 'where', option: 'ui' } });
    expect(form().scope!.label(scopeRow()!.from)).toBe('All');
    expect(scopeRow()).toEqual({ own: false, from: PREF_ELSE, differ: [] });
    expect([form().values.n, row()]).toEqual([2, { own: false, from: { layer: 'shipped', label: 'Shipped' }, over: { layer: 'project', label: 'Project', value: 9 } }]);
    act(() => form().onChange('n', 4));
    expect(store.scope('n', { layer: 'user' })).toEqual(where({ ui: 4 }, 2));
    expect(scopeRow()).toEqual({ own: true, from: 'ui', afterReset: { value: 2, from: PREF_ELSE, proposed: false }, differ: [] });
    expect(row()).toMatchObject({ own: true, afterReset: { value: 2, from: { layer: 'shipped', label: 'Shipped' } } });
    act(() => form().onReset('n'));
    expect([store.isSet('n', { layer: 'user' }), store.get('n', at('ui'))]).toEqual([false, 9]);
  });

  it('is not own at an option the layer itself supplies from a parent, and names the layer', () => {
    const { store } = make(group({ n: scoped('where') }), { user: { n: where({ a: 1 }) } });
    const { row, scopeRow } = bind(store, { scope: { selector: 'where', option: 'a/b' } });
    expect([row(), scopeRow()]).toEqual([{ own: false, from: { layer: 'user', label: 'User' } }, { own: false, from: 'a', differ: [] }]);
  });

  it('is own where the layer holds a value for another option of an inner selector alone', () => {
    const { store } = make(group({ mode: MODE, n: scoped('where', 'mode') }), { user: { n: where({ ui: mode({ light: 8 }) }) }, shipped: { n: 2 } });
    const { form, row, scopeRow } = bind(store, { scope: { selector: 'where', option: 'ui' } });
    expect([form().values.n, scopeRow()]).toEqual([2, { own: true, from: PREF_ELSE, afterReset: { value: 2, from: PREF_ELSE, proposed: false }, differ: [] }]);
    expect(row()).toEqual({ own: true, afterReset: { value: 2, from: { layer: 'shipped', label: 'Shipped' } } });
    act(() => form().onReset('n'));
    expect([store.isSet('n', { layer: 'user' }), scopeRow()!.own]).toEqual([false, false]);
  });

  it("holds a row where the layer's own branch at an outer option stops an edit from being read", () => {
    const { store } = make(group({ mode: MODE, n: scoped('mode', 'where') }), { user: { n: mode({ dark: where({ a: 3 }) }) }, shipped: { n: 2 } });
    const { form, scopeRow } = bind(store, { scope: { selector: 'where', option: 'b' } });
    expect([form().values.n, scopeRow()!.held]).toEqual([2, { why: 'selector', selector: 'Mode', option: 'dark' }]);
    act(() => store.set('mode', 'light'));
    expect(scopeRow()!.held).toBeUndefined();
    act(() => form().onChange('n', 6));
    expect(form().values.n).toBe(6);
  });

  it('names the layer that supplies the value of a row a selector holds, though the row holds one of its own elsewhere', () => {
    const n = scoped('mode', 'where');
    const schema = group({ mode: MODE, n });
    const user = { n: mode({ dark: where({ skulkr: 3 }) }, where({ weasel: 5 })) };
    const rowIn = (held: Parameters<typeof make>[1]) => {
      const { row, scopeRow, form } = bind(make(schema, held).store, { scope: { selector: 'where', option: 'weasel' } });
      return [scopeRow()!.held?.why, form().values.n, row()!.own, row()!.from];
    };
    expect(rowIn({ user, shipped: { n: 9 } })).toEqual(['selector', 9, true, { layer: 'shipped', label: 'Shipped' }]);
    expect(rowIn({ user })).toEqual(['selector', n.default, true, undefined]);
    expect(rowIn({ user: { n: mode({ dark: 4 }, where({ weasel: 5 })) }, shipped: { n: 9 } })).toEqual(['selector', 4, true, { layer: 'user', label: 'User' }]);
  });

  it.each([['holds no value for it', {}], ['holds one', { n: 3 }]])('answers of a split row by another function once a nearer layer locks it, which %s', (_, project) => {
    const { store } = make(group({ mode: MODE, n: scoped('mode', 'where') }), { project, user: { n: mode({ dark: where({ weasel: 3 }, 9) }, 1) } });
    const { form } = bind(store, { layer: 'user', scope: { selector: 'where', option: 'weasel' } });
    const { canEditAt } = form().scope!;
    expect(canEditAt('n', { mode: 'dark' })).toBe(true);
    act(() => store.lock('n', { layer: 'project' }));
    expect([form().scope!.canEditAt('n', { mode: 'dark' }), form().scope!.canEditAt === canEditAt]).toEqual([false, false]);
  });

  it('takes an edit of a pref left empty, whatever a layer behind has, since the other options stay empty', () => {
    const { store } = make(group({ n: number({ default: undefined, scopes: [{ selector: 'where' }] }) }), { project: { n: emptyRecord(0) } });
    const { form } = bind(store, { layer: 'project', scope: { selector: 'where', option: 'weasel' } });
    act(() => store.set('n', 9, { layer: 'user' }));
    expect([form().values.n, form().scope!.canEditAt('n', {})]).toEqual([undefined, true]);
    act(() => form().onChange('n', 5));
    expect([form().values.n, store.get('n'), store.get('n', { at: { where: 'weasel' } })]).toEqual([5, undefined, 5]);
  });

  it('reads and edits a store the app wraps', () => {
    const { store } = make(group({ mode: MODE, n: scoped('where', 'mode') }), { user: { n: where({ weasel: mode({ dark: 1 }, 2) }, 3) } });
    for (const wrapped of [{ ...store }, new Proxy(store, {})]) {
      const { form } = bind(wrapped as typeof store, { layer: 'user', scope: { selector: 'where', option: 'weasel' } });
      expect([form().values.n, form().scope!.canEditAt('n', { mode: 'dark' })]).toEqual([1, true]);
    }
    // One that only passes calls on can't be asked what each layer holds, so its split rows take no edit.
    const passing = Object.fromEntries(Object.entries(store).map(([name, member]) => [name, member])) as unknown as typeof store;
    const { form } = bind(passing, { layer: 'user', scope: { selector: 'where', option: 'weasel' } });
    expect([form().values.n, form().scope!.canEditAt('n', { mode: 'dark' })]).toEqual([1, false]);
  });

  it('holds no row for a branch of a record split in another order, which an edit makes over', () => {
    const { store } = make(group({ size: { ...MODE, name: 'Size' } as PrefLeaf, mode: MODE, n: scoped('mode', 'where') }), { user: { n: { ...where({ dark: 9 }, mode({ dark: 4 }, 3)), $by: 'size' } } });
    const { form, scopeRow } = bind(store, { scope: { selector: 'where', option: 'b' } });
    expect([form().values.n, scopeRow()!.held]).toEqual([9, undefined]);
    act(() => form().onChange('n', 6));
    expect(form().values.n).toBe(6);
  });

  it('shows a selector as its layer has it, and says which option is in force', () => {
    const { store } = make(group({ mode: MODE, n: scoped('mode') }), { project: { mode: 'light' }, user: { n: mode({ dark: 1, light: 2 }) } });
    const { form } = bind(store, { scope: { selector: 'mode', option: 'dark' } });
    expect([form().values, form().layer!.selection]).toEqual([{ mode: 'dark', n: 1 }, { mode: 'light' }]);
    const { selection } = form().layer!;
    act(() => form().onChange('n', 5));
    expect(form().layer!.selection).toBe(selection);
    act(() => form().onChange('mode', 'light'));
    expect([form().values.mode, form().layer!.selection]).toEqual(['light', selection]);
  });
});

describe('an edit of an auto leaf in one layer of several', () => {
  const one = (schema: PrefGroup, held: Records = {}) => openPrefsSync(schema, { layers: [{ name: 'user', storage: testStorage(held).storage }], lineage: WHERE }) as PrefsStore<PrefGroup>;
  const ALL: PrefsScopeOptions = { selector: 'where' };
  const ATS = [at('ui'), at('b'), at(PREF_ELSE)];
  const read = (store: PrefsStore<PrefGroup>, layer?: string) => ATS.map((each) => store.get('n', { ...each, layer }));
  const OVER = group({ n: number({ default: 0, auto: { on: true, value: 7 }, scopes: [{ selector: 'where', overrides: { ui: 1 } }] }) });
  const SPLIT = group({ n: number({ auto: { on: true, value: where({ ui: 5 }, 6) as never }, scopes: [{ selector: 'where' }] }) });

  it.each([['a list proposes a value for', OVER, 7], ['the auto value is split for', SPLIT, 5]])('at All keeps what an option %s read, as in a store of one', (_, schema, kept) => {
    const { store } = make(schema);
    const { form, scopeRow } = bind(store, { scope: ALL });
    expect([form().auto.has('n'), scopeRow()!.held]).toEqual([true, undefined]);
    act(() => form().onChange('n', 50));
    expect([form().values.n, form().auto.has('n'), read(store, 'user')]).toEqual([50, false, [kept, 50, 50]]);
    const alone = one(schema);
    const { result } = renderHook(() => usePrefsState(alone, { scope: ALL }));
    act(() => result.current.form.onChange('n', 50));
    expect(read(alone)).toEqual([kept, 50, 50]);
  });

  it('tells subscribers once, and onChangeAt does the same', () => {
    const { store } = make(SPLIT);
    const { form } = bind(store, { scope: ALL });
    const heard = vi.fn();
    store.subscribe(heard);
    act(() => form().onChangeAt('n', 50, {}));
    expect([read(store, 'user'), heard.mock.calls.length]).toEqual([[5, 50, 50], 1]);
  });

  it('keeps the other options in a form bound to no scope', () => {
    const { store } = make(group({ mode: MODE, n: number({ auto: { on: true, value: mode({ light: 5 }, 6) as never }, scopes: [{ selector: 'mode' }] }) }));
    const { form } = bind(store);
    act(() => form().onChange('n', 50));
    expect([form().values.n, store.get('n', { at: { mode: 'light' }, layer: 'user' })]).toEqual([50, 5]);
  });

  it('is held at All where the outer option keeps its own auto value, which would hide the edit', () => {
    const { store } = make(group({ mode: MODE, n: number({ auto: { on: true, value: mode({ dark: 5 }, 6) as never }, scopes: [{ selector: 'mode' }, { selector: 'where' }] }) }));
    const { form, scopeRow } = bind(store, { scope: ALL });
    expect(scopeRow()!.held).toEqual({ why: 'selector', selector: 'Mode', option: 'dark' });
    act(() => form().onChange('n', 50));
    expect([form().values.n, store.isAuto('n')]).toEqual([5, true]);
  });
});

describe("a layer's own auto mark on a split leaf", () => {
  const MARKED = group({ n: number({ auto: { value: 7 }, scopes: [{ selector: 'where' }] }) });
  const marked = (shipped: Records) => {
    const made = make(MARKED, { shipped });
    act(() => made.store.setAuto('n', true));
    return made;
  };

  it('is taken away by a reset at All, and every option then reads what lies behind', () => {
    const { store } = marked({ n: where({ ui: 3 }, 2) });
    const { form, row, scopeRow } = bind(store, { scope: { selector: 'where' } });
    expect([form().values.n, form().isAtReset('n'), row(), scopeRow()!.afterReset]).toEqual([
      7, false, { own: true, afterReset: { value: 2, from: { layer: 'shipped', label: 'Shipped' } } }, { value: 2, from: PREF_ELSE, proposed: false },
    ]);
    act(() => form().onReset('n'));
    expect([form().values.n, form().auto.has('n'), form().isAtReset('n'), store.isSet('n', { layer: 'user' }), store.get('n', at('ui'))]).toEqual([2, false, true, false, 3]);
  });

  it('is left alone below All', () => {
    const { store } = marked({ n: 2 });
    const { form, row, scopeRow } = bind(store, { scope: { selector: 'where', option: 'ui' } });
    expect([scopeRow()!.held, scopeRow()!.afterReset, row()!.afterReset, form().isAtReset('n')]).toEqual([{ why: 'auto' }, undefined, undefined, true]);
    act(() => form().onReset('n'));
    expect(store.isAuto('n')).toBe(true);
  });
});

describe('which layer a form is on', () => {
  it('is the one a plain write goes to where none is named, or one the store lacks, warning once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store } = make(N);
    const { form, rerender } = bind(store, { layer: 'nope' });
    rerender({ layer: 'nope' });
    act(() => form().onChange('n', 1));
    expect([form().layer!.name, store.isSet('n', { layer: 'user' }), warn.mock.calls.length]).toEqual(['user', true, 1]);
    expect(warn.mock.calls[0]![0]).toContain('"nope"');
  });

  it('is the nearest, every row held, where none can be written, and the one that then can be', () => {
    const store = openPrefsSync(N, { layers: [{ name: 'a', values: { n: 1 } }, { name: 'b', values: { n: 2 } }] }) as PrefsStore<PrefGroup>;
    const { form, row } = bind(store);
    expect([form().layer!.name, form().values.n, row()]).toEqual(['a', 1, { own: true, held: { why: 'readOnly' } }]);
    act(() => store.setLayer('b', { storage: testStorage({ n: 5 }).storage }));
    expect([form().layer!.name, form().values.n, row()!.held]).toEqual(['b', 5, undefined]);
  });

  it('stays the one a write goes to while that has no storage', () => {
    const { store } = make(N, { user: { n: 4 }, shipped: { n: 2 } });
    const { form, row } = bind(store);
    act(() => store.setLayer('user', undefined));
    expect([form().layer!.name, form().values.n, row()]).toEqual(['user', 2, { own: false, from: { layer: 'shipped', label: 'Shipped' }, held: { why: 'empty' } }]);
  });

  it('hears storage that is read late', async () => {
    const late = lateStorage(testStorage({ n: 5 }).storage);
    const opened = openPrefs(N, { layers: [{ name: 'a', storage: testStorage().storage }, { name: 'b', values: {} }], writes: 'a' });
    const store = await opened as PrefsStore<PrefGroup>;
    const { form } = bind(store);
    act(() => store.setLayer('a', { storage: late.storage }));
    expect(form().values.n).toBe(0);
    await act(async () => { late.land(); await store.whenRead(); });
    expect(form().values.n).toBe(5);
  });

  it('form is stable across a write to a layer it does not show and that changes nothing it reads', () => {
    const { store } = make(group({ n: number(), m: number() }), { project: { n: 3 }, user: { n: 4 } });
    const { form } = bind(store, { layer: 'shipped' });
    const shipped = form();
    act(() => store.set('n', 6, { layer: 'user' }));
    expect(form()).toBe(shipped);
    const mine = bind(store);
    const before = mine.form();
    act(() => store.set('n', 6, { layer: 'project' }));
    expect(mine.form()).not.toBe(before);
    expect([mine.form().values, mine.form().auto, mine.form().scopes]).toEqual([before.values, before.auto, before.scopes]);
    expect([mine.form().values === before.values, mine.form().auto === before.auto, mine.form().scopes === before.scopes, mine.form().layer!.selection === before.layer!.selection]).toEqual([true, true, true, true]);
  });
});

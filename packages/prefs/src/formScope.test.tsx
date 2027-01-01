import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type PrefEnum, type PrefGroup, type PrefLeaf, PREF_ELSE } from '@weasel-js/prefs-schema';
import { prefScopeCounts } from './index';
import { usePrefsState } from './react';
import type { PrefsScopeOptions } from './react';
import { at, gates, make, numberOf, SHARED, usual } from './store.origin.fixture';
import { MODE } from './store.notices.fixture';

const MODES = { ...MODE, options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] } as PrefEnum;
const by = ($by: string) => ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ $by, $in, ...(rest.length ? { [PREF_ELSE]: rest[0] } : {}) });
const [where, mode] = [by('where'), by('mode')];
/** A pref split by an enum of the schema's and then by the selector the form is on, and one split the other way round. */
const outer = (extra: object = {}): PrefGroup => gates({ mode: MODES, max: numberOf({ scopes: [{ selector: 'mode' }, { selector: 'where' }], ...extra }) });
const inner = (extra: object = {}): PrefGroup => gates({ mode: MODES, max: numberOf({ scopes: [{ selector: 'where' }, { selector: 'mode' }], ...extra }) });

type Made = ReturnType<typeof make>;
const bind = ({ store }: Pick<Made, 'store'>, option?: string, rest: Partial<PrefsScopeOptions> = {}) => {
  const hook = renderHook((scope: PrefsScopeOptions) => usePrefsState(store, { scope }), { initialProps: { selector: 'where', option, ...rest } });
  const form = () => hook.result.current.form;
  return { ...hook, form, row: (path = 'max') => form().scope!.rows.get(path) };
};

afterEach(() => vi.restoreAllMocks());

describe('a form bound to one scope', () => {
  it("values, onChange, onReset, and isAtReset are the scope's", () => {
    const made = usual();
    const { form } = bind(made, 'weasel/ui');
    expect([form().values.max, form().isAtReset('max'), form().isAtReset('')]).toEqual([8, false, false]);
    act(() => form().onChange('max', 5));
    expect([form().values.max, made.store.get('max', at('weasel/ui')), made.store.get('max', at('weasel')), made.store.get('max')]).toEqual([5, 5, 20, 40]);
    act(() => form().onReset('max'));
    expect([form().values.max, form().isAtReset('max'), made.store.scope('max')]).toEqual([20, true, where({ weasel: 20 })]);
  });

  it('is the shared value with no option, and a reset there keeps what each option holds', () => {
    const made = usual();
    const { form } = bind(made);
    expect([form().scope!.option, form().values.max]).toEqual([undefined, 40]);
    act(() => form().onChange('max', 30));
    expect(made.store.get('max', SHARED)).toBe(30);
    act(() => form().onReset('max'));
    expect([form().values.max, made.store.get('max', at('weasel'))]).toEqual([40, 20]);
  });

  it("the selector's own leaf keeps its current option in values", () => {
    const { store } = make(gates({ mode: MODES, max: numberOf({ scopes: [{ selector: 'mode' }] }) }), [['max', mode({ dark: 1, light: 2 })]]);
    const { form } = bind({ store }, 'light', { selector: 'mode' });
    expect(form().values).toEqual({ mode: 'dark', max: 2 });
    act(() => form().onChange('mode', 'light'));
    expect([form().values.mode, store.get('mode')]).toEqual(['light', 'light']);
  });

  it('rows says own, from, afterReset, and differ', () => {
    const made = usual();
    const row = (option?: string) => bind(made, option).row();
    expect(row('weasel')).toEqual({ own: true, from: 'weasel', afterReset: { value: 40, from: PREF_ELSE, proposed: false }, differ: [{ option: 'weasel/ui', value: 8 }] });
    expect(row('weasel/ui')).toEqual({ own: true, from: 'weasel/ui', afterReset: { value: 20, from: 'weasel', proposed: false }, differ: [] });
    expect(row('weasel/ui/Slider')).toEqual({ own: false, from: 'weasel/ui', differ: [] });
    expect(row()).toEqual({ own: false, from: PREF_ELSE, differ: [{ option: 'weasel', value: 20 }, { option: 'weasel/ui', value: 8 }] });
    act(() => made.store.set('max', 5, SHARED));
    expect(row()).toEqual({ own: true, from: PREF_ELSE, afterReset: { value: 40, from: PREF_ELSE, proposed: false }, differ: [{ option: 'weasel', value: 20 }, { option: 'weasel/ui', value: 8 }] });
  });

  it('a value the schema proposes is own, and a reset goes back to it', () => {
    const { form, row } = bind(make(gates({ max: numberOf({ defaultScope: where({ weasel: 2 }, 40) }) })), 'weasel');
    expect(row()).toEqual({ own: true, from: 'weasel', differ: [] });
    act(() => form().onChange('max', 3));
    expect(row()).toEqual({ own: true, from: 'weasel', afterReset: { value: 2, from: 'weasel', proposed: true }, differ: [] });
  });

  it('has a row for each leaf the selector splits, and leaves the others alone below the shared value', () => {
    const schema = gates({ max: numberOf(), plain: numberOf({ scopes: undefined }) });
    const made = make(schema, [['plain', 7], ['max', where({ weasel: 1 }, 2)]]);
    const below = bind(made, 'weasel');
    expect([...below.form().scope!.rows.keys()]).toEqual(['max']);
    expect(below.form().values).toEqual({ max: 1, plain: 7 });
    made.heard.length = 0;
    act(() => below.form().onReset(''));
    expect([made.store.stored(), below.form().isAtReset(''), made.heard.length]).toEqual([{ max: where({}, 2), plain: 7 }, true, 1]);
    const shared = bind(made);
    expect(shared.form().isAtReset('plain')).toBe(false);
    act(() => shared.form().onReset(''));
    expect([made.store.get('plain'), made.store.get('max'), shared.form().isAtReset('')]).toEqual([40, 40, true]);
  });

  it('onChangeAt writes at the option, with what it names over it, and at no other option', () => {
    const made = make(inner(), [['max', where({ weasel: mode({ dark: 1 }, 2) })]]);
    const { form } = bind(made, 'weasel');
    act(() => form().onChangeAt('max', 3, { mode: 'light' }));
    expect(['dark', 'light'].map((id) => made.store.get('max', { at: { where: 'weasel', mode: id } }))).toEqual([1, 3]);
    const before = made.store.scope('max');
    act(() => form().onChangeAt('max', 4, { mode: 'light', where: PREF_ELSE }));
    expect([form().scope!.canEditAt('max', { mode: 'light', where: PREF_ELSE }), made.store.scope('max')]).toEqual([false, before]);
  });
});

describe('the values a split row opens to', () => {
  const answers = ({ form }: ReturnType<typeof bind>, path = 'max') => ['dark', 'light'].map((id) => form().scope!.canEditAt(path, { mode: id }));

  it('take no edit where the option of an outer selector holds a plain value, which it would be for every option', () => {
    const made = make(outer(), [['mode', 'light'], ['max', mode({ dark: 9 }, where({ weasel: 5 }, 40))]]);
    const bound = bind(made, 'weasel');
    const before = made.store.scope('max');
    expect([bound.row()!.held, answers(bound)]).toEqual([undefined, [false, false]]);
    act(() => { for (const id of ['dark', 'light']) bound.form().onChangeAt('max', 77, { mode: id }); });
    expect(made.store.scope('max')).toEqual(before);
  });

  it('take one where the option is split by the form’s selector too, though the row be held', () => {
    const made = make(outer(), [['max', mode({ dark: where({ weasel: 3 }, 9) }, where({ weasel: 5 }, 40))]]);
    const bound = bind(made, 'weasel');
    expect([bound.row()!.held?.why, answers(bound)]).toEqual(['selector', [true, false]]);
    act(() => bound.form().onChangeAt('max', 77, { mode: 'dark' }));
    expect(made.store.scope('max')).toEqual(mode({ dark: where({ weasel: 77 }, 9) }, where({ weasel: 5 }, 40)));
  });

  it('take one of a selector inside the form’s, whatever is stored there', () => {
    const made = make(inner(), [['max', where({ weasel: 5 }, mode({ dark: 9 }, 40))]]);
    const bound = bind(made, 'weasel');
    expect(answers(bound)).toEqual([true, true]);
    act(() => bound.form().onChangeAt('max', 77, { mode: 'dark' }));
    expect(made.store.scope('max')).toEqual(where({ weasel: 77 }, mode({ dark: 9 }, 40)));
  });

  it('take one at All only where no option holds a value apart from it', () => {
    const made = make(outer(), [['max', mode({ dark: 9 }, where({ weasel: 5 }, 40))]]);
    const bound = bind(made);
    expect(answers(bound)).toEqual([true, false]);
    act(() => bound.form().onChangeAt('max', 77, { mode: 'dark' }));
    expect(made.store.scope('max')).toEqual(mode({ dark: 77 }, where({ weasel: 5 }, 40)));
  });

  it('take none in a row held whole', () => {
    expect(answers(bind(make(inner({ scopes: [{ selector: 'where', overrides: ['weasel'] }, { selector: 'mode' }] })), 'weasel/ui'))).toEqual([false, false]);
    expect(answers(bind(make(inner({ auto: { on: true, value: 6 } })), 'weasel'))).toEqual([false, false]);
  });

  it('are asked again where the answer is another', () => {
    const made = make(outer(), [['mode', 'light'], ['max', mode({ dark: 9 }, where({ weasel: 5 }, 40))]]);
    const bound = bind(made, 'weasel');
    const before = bound.form();
    act(() => made.store.set('max', mode({ dark: where({ skulkr: 3 }, 9) }, where({ weasel: 5 }, 40))));
    expect([answers(bound), bound.form() === before]).toEqual([[true, false], false]);
  });
});

describe('a row an edit could not stay in the scope of', () => {
  it('is held by a closed list that leaves the option out, naming whose value it reads', () => {
    const made = usual({ scopes: [{ selector: 'where', overrides: ['weasel'] }] });
    const { form, row } = bind(made, 'weasel/ui');
    expect([form().values.max, row()]).toEqual([20, { own: false, from: 'weasel', differ: [], held: { why: 'unlisted', option: 'weasel' } }]);
    act(() => { form().onChange('max', 1); form().onReset('max'); });
    expect([made.store.get('max', at('weasel')), form().isAtReset('max')]).toEqual([20, true]);
    expect(bind(made, 'onto').row()!.held).toEqual({ why: 'unlisted', option: PREF_ELSE });
  });

  it('is held at an option the enum does not have, which would be read as its current one', () => {
    const { store } = make(gates({ mode: MODES, max: numberOf({ scopes: [{ selector: 'mode' }] }) }), [['max', mode({ dark: 1 }, 5)]]);
    const { form, row } = bind({ store }, 'gone', { selector: 'mode' });
    expect([form().values.max, row()]).toEqual([5, { own: false, from: PREF_ELSE, differ: [{ option: 'dark', value: 1 }], held: { why: 'unlisted', option: PREF_ELSE } }]);
  });

  it('an auto row is held below All and not at All', () => {
    const made = usual({ auto: { value: 12 } });
    act(() => made.store.setAuto('max', true));
    const below = bind(made, 'weasel');
    expect([below.form().values.max, below.form().auto.has('max'), below.row()]).toEqual([12, true, { own: false, from: PREF_ELSE, differ: [], held: { why: 'auto' } }]);
    act(() => { below.form().onChange('max', 1); below.form().onAutoChange('max', false); });
    expect(made.store.isAuto('max')).toBe(true);
    const shared = bind(made);
    expect(shared.row()!.held).toBeUndefined();
    act(() => shared.form().onAutoChange('max', false));
    expect([made.store.isAuto('max'), below.row()!.held]).toEqual([false, undefined]);
  });

  it("is held by an outer selector whose current option holds a value, and names both as shown", () => {
    const made = make(outer(), [['max', mode({ dark: 9 }, 5)]]);
    const { form, row } = bind(made, 'weasel');
    expect([form().values.max, row()!.held, row()!.afterReset]).toEqual([9, { why: 'selector', selector: 'Mode', option: 'Dark' }, undefined]);
    act(() => form().onChange('max', 1));
    expect(made.store.scope('max')).toEqual(mode({ dark: 9 }, 5));
    act(() => made.store.set('mode', 'light'));
    expect([form().values.max, row()!.held]).toEqual([5, undefined]);
  });

  it('is held by one whose current option is split and holds nothing for this one, since an edit would not be read', () => {
    const made = make(outer(), [['max', mode({ dark: where({ weasel: 9 }) }, 5)]]);
    expect(bind(made, 'onto').row()!.held).toEqual({ why: 'selector', selector: 'Mode', option: 'Dark' });
  });

  it('an outer selector holding nothing does not hold the row, and an edit lands at the option', () => {
    const made = make(outer(), [['max', mode({ light: 3 }, 5)]]);
    const { form, row } = bind(made, 'ui');
    expect(row()!.held).toBeUndefined();
    act(() => form().onChange('max', 1));
    expect(made.store.scope('max')).toEqual(mode({ light: 3 }, where({ ui: 1 }, 5)));
    act(() => made.store.set('max', undefined as never, { at: { mode: 'light', where: PREF_ELSE } }));
    expect(made.store.get('max', { at: { where: 'ui', mode: 'dark' } })).toBe(1);
    const open = make(outer(), []);
    const late = bind(open, 'ui');
    act(() => late.form().onChange('max', 1));
    act(() => open.store.set('mode', 'light'));
    expect(open.store.get('max', at('ui'))).toBe(1);
  });

  it('holds an auto row that computes nothing at All, where the schema gives the outer option a value an edit would be hidden by', () => {
    const made = make(outer({ auto: {}, defaultScope: mode({ dark: 41 }) }), []);
    act(() => made.store.setAuto('max', true));
    const { form, row } = bind(made);
    expect(row()!.held).toEqual({ why: 'selector', selector: 'Mode', option: 'Dark' });
    act(() => made.store.set('mode', 'light'));
    expect(row()!.held).toBeUndefined();
    act(() => form().onChange('max', 7));
    expect(form().values.max).toBe(7);
  });
});

describe('a value still split by a selector its leaf has dropped', () => {
  it('is reset in one press, whatever that selector splits it into', () => {
    const made = make(gates({ mode: MODES, max: numberOf() }), [['max', mode({ dark: where({}, 7), light: 6 }, 4)]]);
    const { form, row } = bind(made);
    expect([form().values.max, row()!.afterReset]).toEqual([7, { value: 40, from: PREF_ELSE, proposed: false }]);
    act(() => form().onReset('max'));
    expect([form().values.max, form().isAtReset('max'), row()!.own]).toEqual([40, true, false]);
  });
});

describe('a row an inner selector splits', () => {
  it('is reset whole, to what the form then reads under the current option', () => {
    const made = make(inner(), [['max', where({ weasel: mode({ dark: 20 }, 21), 'weasel/ui': mode({ dark: 8 }, 9) })]]);
    const { form, row } = bind(made, 'weasel/ui');
    expect(row()!.afterReset).toEqual({ value: 20, from: 'weasel', proposed: false });
    act(() => form().onReset('max'));
    expect([form().values.max, form().isAtReset('max'), made.store.scope('max')]).toEqual([20, true, where({ weasel: mode({ dark: 20 }, 21) })]);
  });

  it('is own where it holds a value for another option of that selector alone', () => {
    const { row, form } = bind(make(inner(), [['max', where({ weasel: 20, 'weasel/ui': mode({ light: 8 }) }, 1)]]), 'weasel/ui');
    expect([form().values.max, row()!.own, row()!.afterReset]).toEqual([40, true, { value: 20, from: 'weasel', proposed: false }]);
    act(() => form().onReset('max'));
    expect([row()!.own, row()!.afterReset]).toEqual([false, undefined]);
  });
});

describe('prefScopeCounts', () => {
  const split = () => make(gates({ max: numberOf(), min: numberOf(), one: numberOf({ scopes: [] }) }), [
    ['max', where({ weasel: 20, 'weasel/ui': 8 }, 9)], ['min', where({ weasel: 3 })], ['one', 7],
  ]);

  it('counts the prefs with a value of their own at each option, the shared value among them', () => {
    expect(prefScopeCounts(split().store, { selector: 'where' })).toEqual(new Map([[PREF_ELSE, 1], ['weasel', 2], ['weasel/ui', 1]]));
  });

  it('leaves out an option with none, and one `label` leaves out', () => {
    const { store } = split();
    act(() => store.reset('min', { at: { where: 'weasel' } }));
    act(() => store.reset('max', { at: { where: 'weasel' } }));
    const counts = prefScopeCounts(store, { selector: 'where' });
    expect([counts.has('weasel'), counts.get('weasel/ui')]).toEqual([false, 1]);
    expect(prefScopeCounts(store, { selector: 'where', label: (id) => (id === 'weasel/ui' ? undefined : id) }).has('weasel/ui')).toBe(false);
  });
});

describe('what a form shows of an option', () => {
  it('a label of undefined drops the id from differ', () => {
    const { row, form } = bind(usual(), undefined, { label: (id) => (id === 'weasel' ? undefined : id.toUpperCase()), sharedLabel: 'Everywhere' });
    expect(row()!.differ).toEqual([{ option: 'weasel/ui', value: 8 }]);
    expect([form().scope!.label('weasel/ui'), form().scope!.label('weasel'), form().scope!.label(PREF_ELSE)]).toEqual(['WEASEL/UI', undefined, 'Everywhere']);
    expect(bind(usual(), 'weasel/ui/x', { label: () => undefined }).row()!.from).toBe('weasel/ui');
  });

  it("defaults to the id, and to an enum option's own label", () => {
    expect([bind(usual()).form().scope!.label('weasel'), bind(usual()).form().scope!.label(PREF_ELSE)]).toEqual(['weasel', 'All']);
    const { label } = bind(make(gates({ mode: MODES, max: numberOf({ scopes: [{ selector: 'mode' }] }) })), 'dark', { selector: 'mode' }).form().scope!;
    expect([label('dark'), label('gone')]).toEqual(['Dark', 'gone']);
  });

  it('a label written inline makes no new form until it answers otherwise', () => {
    const made = usual();
    const hook = renderHook(({ up }) => usePrefsState(made.store, { scope: { selector: 'where', label: (id) => (up ? id.toUpperCase() : id) } }), { initialProps: { up: false } });
    const before = hook.result.current.form;
    hook.rerender({ up: false });
    expect(hook.result.current.form).toBe(before);
    hook.rerender({ up: true });
    expect(hook.result.current.form).not.toBe(before);
    expect([hook.result.current.form.scope!.label('weasel'), hook.result.current.form.scope!.label('other')]).toEqual(['WEASEL', 'OTHER']);
    expect(hook.result.current.form.scope!.rows).toBe(before.scope!.rows);
  });
});

describe('the form staying the same object', () => {
  it('form is stable', () => {
    const [made, other] = [usual(), usual()];
    const { form, rerender } = bind(made, 'weasel');
    const before = form();
    rerender({ selector: 'where', option: 'weasel' });
    act(() => other.store.set('max', 1, at('weasel')));
    expect(form()).toBe(before);
    act(() => made.store.set('max', 20, at('weasel')));
    expect(form()).toBe(before);
    act(() => made.store.set('max', 1, at('onto')));
    expect([form().scopes.get('max') === before.scopes.get('max'), form().values === before.values, form().scope === before.scope]).toEqual([false, true, true]);
    act(() => made.store.set('max', 1, at('weasel')));
    expect(form()).not.toBe(before);
    expect([form().auto === before.auto, form().onChange === before.onChange, form().values.max]).toEqual([true, true, 1]);
  });

  it("no scope option and one layer give today's binding", () => {
    const { store } = usual();
    const { result } = renderHook(() => usePrefsState(store));
    expect(Object.keys(result.current.form)).toEqual(['schema', 'values', 'onChange', 'auto', 'onAutoChange', 'onReset', 'isAtReset', 'scopes', 'onChangeAt', 'chainOf', 'writesTo']);
    expect(result.current.form.values).toBe(store.values());
    const scoped = renderHook(() => usePrefsState(store, { scope: { selector: 'where' }, layer: 'nope' })).result.current;
    expect(['scope' in scoped.form, 'layer' in scoped.form]).toEqual([true, false]);
    expect(scoped.values).toBe(store.values());
  });

  it('hears new parents, and another option, and nothing once unmounted', () => {
    const parents = new Map([['b', 'a']]);
    const changed = new Set<() => void>();
    const live = { parentOf: (id: string) => parents.get(id), subscribe: (on: () => void) => { changed.add(on); return () => { changed.delete(on); }; } };
    const made = make(gates({ max: numberOf() }), [['max', where({ a: 1, c: 3 })]], { where: live });
    const { form, row, rerender, unmount } = bind(made, 'b');
    expect([form().values.max, row()!.from]).toEqual([1, 'a']);
    act(() => { parents.set('b', 'c'); changed.forEach((on) => on()); });
    expect([form().values.max, row()!.from]).toEqual([3, 'c']);
    rerender({ selector: 'where', option: 'a' });
    expect([form().values.max, form().scope!.option]).toEqual([1, 'a']);
    const subscribe = vi.spyOn(made.store, 'subscribe');
    const last = form();
    unmount();
    act(() => made.store.set('max', 9, at('a')));
    expect([form() === last, subscribe.mock.calls.length]).toEqual([true, 0]);
  });

  it('works under StrictMode', () => {
    const { store } = usual();
    const { result } = renderHook(() => usePrefsState(store, { scope: { selector: 'where', option: 'weasel' } }), { wrapper: StrictMode });
    act(() => result.current.form.onChange('max', 3));
    expect(result.current.form.values.max).toBe(3);
  });
});

it('keeps unsplit siblings when resetting a form on a missing option', () => {
  const schema = gates({ mode: MODES, plain: numberOf({ scopes: undefined }), max: numberOf({ scopes: [{ selector: 'mode' }] }) });
  const { store } = make(schema, [['plain', 7]]);
  const { form } = bind({ store }, 'removed', { selector: 'mode' });
  act(() => form().onReset(''));
  expect(store.get('plain')).toBe(7);
});

it('reports an empty option ID as the source of its stored value', () => {
  const modeWithEmpty = { ...MODE, options: [...MODES.options, { value: '', label: 'None' }] };
  const schema = gates({ mode: modeWithEmpty, max: numberOf({ scopes: [{ selector: 'mode' }] }) });
  const { store } = make(schema, [['max', mode({ '': 17 }, 4)]]);
  const { row } = bind({ store }, '', { selector: 'mode' });
  expect(row()?.from).toBe('');
});

it('counts a stored option even when an outer selector reads a different branch', () => {
  const { store } = make(outer(), [['mode', 'light'], ['max', mode({ dark: where({ weasel: 8 }) })]]);
  expect(prefScopeCounts(store, { selector: 'where' }).get('weasel')).toBe(1);
  store.set('mode', 'dark');
  expect(prefScopeCounts(store, { selector: 'where' }).get('weasel')).toBe(1);
});

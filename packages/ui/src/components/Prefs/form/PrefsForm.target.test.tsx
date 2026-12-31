import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrefsStore } from '@weasel-js/prefs';
import { BY_WHERE, drawForm, layeredOf, leaf, number, root, storeOf, where } from './scoped.fixture';

const words = (name: string, extra: object = {}) => leaf('string', name, 'plain', { ...BY_WHERE, ...extra });
const box = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const spin = (name: string) => screen.getByRole<HTMLInputElement>('spinbutton', { name });
const stored = (store: PrefsStore<ReturnType<typeof root>>) => store.stored();

describe('changing the scope mid-edit', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const settle = () => act(() => { vi.advanceTimersByTime(5000); });

  it('lands text still waiting where it was typed, and what is typed next where the form then is', () => {
    const store = storeOf(root({ words: words('Words') }), { words: where({ weasel: 'w' }) });
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    const field = box('Words');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'ui' } });
    expect(stored(store)).toEqual({ words: where({ weasel: 'w' }) });
    goTo({ option: 'weasel/core' });
    expect(stored(store)).toEqual({ words: where({ weasel: 'w', 'weasel/ui': 'ui' }) });
    expect(box('Words')).toBe(field);
    expect(field).toHaveFocus();
    expect(field).toHaveValue('w');
    fireEvent.change(field, { target: { value: 'core' } });
    settle();
    fireEvent.blur(field);
    expect(stored(store)).toEqual({ words: where({ weasel: 'w', 'weasel/ui': 'ui', 'weasel/core': 'core' }) });
  });

  it('leaves the text open where only what the scope follows changed', () => {
    let parent = 'weasel';
    const store = storeOf(root({ words: words('Words') }), { words: where({ weasel: 'w', skulkr: 's' }) }, (id) => (id === 'ui' ? parent : undefined));
    drawForm(store, { option: 'ui' });
    const field = box('Words');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'mine' } });
    parent = 'skulkr';
    act(() => store.set('words', 's2', { at: { where: 'skulkr' } }));
    expect(field).toHaveValue('mine');
    settle();
    fireEvent.blur(field);
    expect(stored(store)).toEqual({ words: where({ weasel: 'w', skulkr: 's2', ui: 'mine' }) });
  });

  it.each([
    ['a number', () => number('Limit'), 'spinbutton', '7', 7],
    ['a text area', () => words('Limit', { control: 'textarea' }), 'textbox', 'long', 'long'],
    ['a slider’s readout', () => number('Limit', { control: 'slider', min: 0, max: 100, step: 1 }), 'spinbutton', '7', 7],
  ] as const)('settles %s where it was typed', (_, pref, role, typed, value) => {
    const store = storeOf(root({ limit: pref() }), {});
    const { goTo, slot } = drawForm(store, { option: 'weasel/ui' });
    const fieldOf = () => within(slot('limit')!).getAllByRole<HTMLInputElement>(role)[0]!;
    const before = fieldOf().value;
    act(() => fieldOf().focus());
    fireEvent.change(fieldOf(), { target: { value: typed } });
    goTo({ option: 'skulkr' });
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': value }) });
    expect(fieldOf()).toHaveValue(before);
    fireEvent.blur(fieldOf());
    settle();
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': value }) });
  });

  it('settles a color being picked', () => {
    const store = storeOf(root({ limit: leaf('color', 'Limit', '#112233', BY_WHERE) }));
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    const field = screen.getByLabelText<HTMLInputElement>('Limit');
    fireEvent.input(field, { target: { value: '#445566' } });
    goTo({ option: 'skulkr' });
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': '#445566' }) });
    expect(field).toHaveValue('#112233');
    fireEvent.input(field, { target: { value: '#778899' } });
    fireEvent.blur(field);
    settle();
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': '#445566', skulkr: '#778899' }) });
  });

  it('settles a slider’s drag, and takes no more of it', () => {
    const store = storeOf(root({ limit: number('Limit', { control: 'slider', min: 0, max: 100, step: 1 }) }));
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: 'Limit' });
    fireEvent.pointerDown(slider, { pointerId: 1, button: 0 });
    fireEvent.input(slider, { target: { value: '50' } });
    goTo({ option: 'skulkr' });
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': 50 }) });
    fireEvent.pointerUp(window, { pointerId: 1 });
    settle();
    expect(stored(store)).toEqual({ limit: where({ 'weasel/ui': 50 }) });
  });

  it('ends a stepper held down', () => {
    const store = storeOf(root({ limit: number('Limit', { min: 0, max: 100, step: 1 }) }));
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Increase Limit' }), { pointerId: 1, button: 0 });
    settle();
    goTo({ option: 'skulkr' });
    const held = stored(store);
    settle();
    expect(stored(store)).toEqual(held);
    expect(Object.keys((held.limit as { $in: object }).$in)).toEqual(['weasel/ui']);
  });

  it('makes a token of the text typed into a list', () => {
    const list = leaf('list', 'Tags', [], { ...BY_WHERE, control: 'tokens', item: leaf('string', 'Tag', '') });
    const store = storeOf(root({ tags: list }));
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    const field = screen.getAllByRole<HTMLInputElement>('textbox')[0]!;
    fireEvent.change(field, { target: { value: 'one' } });
    goTo({ option: 'skulkr' });
    expect(stored(store)).toEqual({ tags: where({ 'weasel/ui': ['one'] }) });
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('');
  });

  it('starts a map’s rows from the new scope’s own', () => {
    const map = leaf('map', 'Map', { a: 'x' }, { ...BY_WHERE, item: leaf('string', 'Item', '') });
    const store = storeOf(root({ map }));
    const { goTo } = drawForm(store, { option: 'weasel/ui' });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));
    const rows = () => screen.getAllByRole('textbox', { name: /key$/ }).length;
    expect(rows()).toBe(2);
    goTo({ option: 'skulkr' });
    expect(rows()).toBe(1);
  });

  describe('of what is typed inside an entry', () => {
    const text = (name: string, extra: object = {}) => leaf('string', name, '', extra);
    const change = (field: HTMLElement, value: string) => {
      act(() => field.focus());
      fireEvent.change(field, { target: { value } });
    };
    const fields = () => screen.getAllByRole<HTMLInputElement>('textbox');
    const keys = () => fields().filter((el) => /key$/.test(el.getAttribute('aria-label')!));
    const add = (at = -1) => fireEvent.click(screen.getAllByRole('button', { name: /add/i }).at(at)!);

    it('leaves a map’s value with no key yet where it was typed', () => {
      const store = storeOf(root({ map: leaf('map', 'Map', { a: 'x' }, { ...BY_WHERE, item: text('Item') }) }));
      const { goTo } = drawForm(store, { option: 'weasel/ui' });
      add();
      change(fields().at(-1)!, 'half');
      goTo({ option: 'skulkr' });
      expect([keys().map((el) => el.value), fields().map((el) => el.value)]).toEqual([['a'], ['a', 'x']]);
      add();
      change(keys().at(-1)!, 'b');
      settle();
      expect(stored(store)).toEqual({ map: where({ 'weasel/ui': { a: 'x' }, skulkr: { a: 'x', b: '' } }) });
    });

    it('leaves it there for a map inside another', () => {
      const store = storeOf(root({ map: leaf('map', 'Map', { a: { b: 'x' } }, { ...BY_WHERE, item: leaf('map', 'Inner', {}, { item: text('Item') }) }) }));
      const { goTo } = drawForm(store, { option: 'weasel/ui' });
      add(0);
      change(fields().at(-1)!, 'half');
      goTo({ option: 'skulkr' });
      expect(fields().map((el) => el.value)).toEqual(['a', 'b', 'x']);
      settle();
      expect(JSON.stringify(stored(store))).not.toMatch(/skulkr|half/);
    });

    it('lands a list’s entry and an object’s field where they were typed', () => {
      const store = storeOf(root({
        list: leaf('list', 'List', ['x'], { ...BY_WHERE, item: text('Entry') }),
        size: leaf('object', 'Size', { w: 'one', h: 'two' }, { ...BY_WHERE, children: { w: text('W'), h: text('H') } }),
      }));
      const { goTo } = drawForm(store, { option: 'weasel/ui' });
      add();
      change(fields()[1]!, 'half');
      goTo({ option: 'skulkr' });
      expect(stored(store)).toEqual({ list: where({ 'weasel/ui': ['x', 'half'] }) });
      expect(fields().map((el) => el.value)).toEqual(['x', 'one', 'two']);
      change(fields()[2]!, 'three');
      goTo({ option: 'weasel' });
      settle();
      expect(stored(store)).toEqual({ list: where({ 'weasel/ui': ['x', 'half'] }), size: where({ skulkr: { w: 'one', h: 'three' } }) });
      expect(fields().map((el) => el.value)).toEqual(['x', 'one', 'two']);
    });
  });
});

describe('changing the layer mid-edit', () => {
  it('lands the text in the layer it was typed in', () => {
    const store = layeredOf(root({ words: words('Words') }));
    const { goTo } = drawForm(store, { layer: 'user', scoped: false });
    const field = box('Words');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'mine' } });
    goTo({ layer: 'project' });
    expect(store.holding('words')).toEqual(['user']);
    expect(store.get('words')).toBe('mine');
    expect(field).toHaveFocus();
  });
});

describe('a lock arriving mid-edit', () => {
  it.each(['words', 'limit'])('ends the edit of %s without writing it, and focus goes to the form', async (path) => {
    const store = layeredOf(root({ words: words('Words'), limit: number('Limit') }), { project: { words: 'theirs', limit: 3 } });
    const { form } = drawForm(store, { layer: 'user', scoped: false });
    const field = path === 'words' ? box('Words') : spin('Limit');
    act(() => field.focus());
    fireEvent.change(field, { target: { value: path === 'words' ? 'mine' : '9' } });
    act(() => { store.lock(path, { layer: 'project' }); });
    expect(field).toHaveAttribute('aria-disabled', 'true');
    expect(field).toHaveValue(path === 'words' ? 'theirs' : '3');
    expect(form()).toHaveFocus();
    expect(store.holding(path)).toEqual(['project']);
    await act(async () => { await new Promise((done) => { setTimeout(done, 600); }); });
    expect(store.holding(path)).toEqual(['project']);
  });
});

describe('where focus goes', () => {
  const SCHEMA = root({ first: number('First'), same: number('Same', { scopes: [] }), last: number('Last') });

  it('stays on the row’s control across a scope change', () => {
    const { goTo } = drawForm(storeOf(SCHEMA), { option: 'weasel' });
    const field = spin('Last');
    act(() => field.focus());
    goTo({ option: 'skulkr' });
    expect(spin('Last')).toBe(field);
    expect(field).toHaveFocus();
  });

  it('goes to the form when the row leaves, and Tab goes on from where the row was', async () => {
    const user = userEvent.setup();
    const { goTo, form } = drawForm(storeOf(SCHEMA), { fixed: true });
    act(() => spin('Same').focus());
    goTo({ option: 'weasel' });
    expect(form()).toHaveFocus();
    await user.tab();
    expect(spin('Last')).toHaveFocus();
    goTo({ option: undefined });
    act(() => spin('Same').focus());
    goTo({ option: 'weasel' });
    await user.tab({ shift: true });
    expect(spin('First')).toHaveFocus();
  });

  it('and Tab goes on from the form’s start once focus has been elsewhere', async () => {
    const user = userEvent.setup();
    const { goTo, form } = drawForm(storeOf(SCHEMA));
    act(() => spin('Same').focus());
    goTo({ option: 'weasel' });
    act(() => form().blur());
    act(() => form().focus());
    await user.tab();
    expect(spin('First')).toHaveFocus();
  });

  it('goes to the row’s control from a name in its note', async () => {
    const user = userEvent.setup();
    drawForm(storeOf(SCHEMA, { last: where({ weasel: 5 }) }));
    act(() => screen.getByRole('button', { name: 'weasel' }).focus());
    await user.keyboard('{Enter}');
    expect(spin('Last')).toHaveFocus();
  });

  it('goes to the row’s control from a name in the menu of the rest', async () => {
    const user = userEvent.setup();
    drawForm(storeOf(SCHEMA, { last: where({ a: 1, b: 2, c: 3, d: 4, e: 5 }) }));
    act(() => screen.getByRole('button', { name: '2 more' }).focus());
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('menuitem', { name: '5 in e' }));
    expect(spin('Last')).toHaveValue('5');
    expect(spin('Last')).toHaveFocus();
  });

  it('leaves focus where it has gone since an app turned down a name', () => {
    const { goTo } = drawForm(storeOf(SCHEMA, { last: where({ weasel: 5 }) }), { fixed: true, props: { onScopeChange: () => {} } });
    fireEvent.click(screen.getByRole('button', { name: 'weasel' }));
    const outside = document.body.appendChild(document.createElement('button'));
    outside.focus();
    goTo({ option: 'skulkr' });
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('leaves focus outside the form alone', () => {
    const { goTo } = drawForm(storeOf(SCHEMA));
    const outside = document.body.appendChild(document.createElement('button'));
    outside.focus();
    goTo({ option: 'weasel' });
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('takes no focus of its own in a form bound to neither', () => {
    const { form } = drawForm(storeOf(SCHEMA), { scoped: false });
    expect(form()).not.toHaveAttribute('tabindex');
  });
});

describe.each(['a lock', 'the app’s `disabledPaths`'] as const)('a control disabled by %s while it has focus', (by) => {
  const PATHS = ['first', 'mid', 'last', 'end'];
  const SCHEMA = root({ first: number('First'), mid: number('Mid'), last: number('Last'), end: number('End') });
  const outside: HTMLElement[] = [];
  afterEach(() => { for (const el of outside.splice(0)) el.remove(); });

  /** A form between two buttons, with focus in `focused` as `paths` are disabled. */
  const draw = (focused: string, paths: readonly string[], fixed = true) => {
    const store = layeredOf(SCHEMA);
    const { give, form } = drawForm(store, { layer: 'user', scoped: false, fixed });
    const [before, after] = [document.createElement('button'), document.createElement('button')];
    document.body.prepend(before);
    document.body.append(after);
    outside.push(before, after);
    act(() => spin(focused).focus());
    if (by === 'a lock') act(() => store.lock([...paths], { layer: 'project' }));
    else give({ disabledPaths: new Set(paths) });
    expect(form()).toHaveFocus();
    return { user: userEvent.setup(), form, before, after };
  };

  it.each([['Tab', false, 'End'], ['Shift+Tab', true, 'Mid']] as const)('goes to the form, from which %s goes on to the row beside it', async (_, shift, to) => {
    const { user } = draw('Last', ['last']);
    await user.tab({ shift });
    expect(spin(to)).toHaveFocus();
  });

  it.each([['the first row', ['first']], ['the first of rows all disabled', PATHS]] as const)('Shift+Tab leaves the form from %s', async (_, paths) => {
    const { user, before } = draw('First', paths);
    await user.tab({ shift: true });
    expect(before).toHaveFocus();
  });

  it.each([['the last row', ['end']], ['the last of rows all disabled', PATHS]] as const)('Tab leaves the form from %s', async (_, paths) => {
    const { user, after } = draw('End', paths);
    await user.tab();
    expect(after).toHaveFocus();
  });

  it('stops at the name of what locks the row, where that goes somewhere', async () => {
    const { user } = draw('Last', ['last'], false);
    await user.tab();
    if (by === 'a lock') expect(screen.getByRole('button', { name: 'Project' })).toHaveFocus();
    else expect(spin('End')).toHaveFocus();
  });

  it('forgets the row once focus has left the form', async () => {
    const { user, form, before } = draw('Last', ['last']);
    act(() => before.focus());
    act(() => form().focus());
    await user.tab();
    expect(spin('First')).toHaveFocus();
  });

  it('keeps the row while the window is away', async () => {
    const { user, form } = draw('Last', ['last']);
    // A window that loses focus sends the element with it a blur, and leaves it the document's active one.
    fireEvent.blur(form());
    fireEvent.focus(form());
    await user.tab();
    expect(spin('End')).toHaveFocus();
  });
});

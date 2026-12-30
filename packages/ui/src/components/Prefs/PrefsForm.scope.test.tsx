import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PREF_ELSE, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { METRIC_MM } from '@weasel-js/quantity';
import { drawForm, leaf, number, root, storeOf, where } from './scoped.fixture';
import type { LeafContext } from './renderContext';

const N = (extra: object = {}) => root({ limit: number('Limit', extra) });
const spin = (name = 'Limit') => screen.getByRole<HTMLInputElement>('spinbutton', { name });
const type = (field: HTMLElement, value: string): void => {
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const MODE: PrefLeaf = {
  kind: 'enum', name: 'Mode', description: '', default: 'dark',
  options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }],
} as PrefLeaf;

describe('what a row says of its scope', () => {
  it('names the option a row reads, and the shared value', () => {
    const store = storeOf(N(), { limit: where({ weasel: 20 }) });
    const { note, own, goTo } = drawForm(store, { option: 'weasel/ui' });
    expect([note('limit'), own('limit')]).toEqual(['from weasel', false]);
    expect(spin()).toHaveAccessibleDescription('from weasel');
    goTo({ option: 'skulkr' });
    expect(note('limit')).toBe('from All');
    expect(spin()).toHaveValue('40');
  });

  it('gives an own value what is behind it, and a reset that follows again', () => {
    const store = storeOf(N(), { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    const { note, own } = drawForm(store, { option: 'weasel/ui' });
    expect([note('limit'), own('limit')]).toEqual(['20 in weasel', true]);
    expect(spin()).toHaveAccessibleDescription('20 in weasel');
    fireEvent.click(screen.getByRole('button', { name: 'Follow weasel again, Limit' }));
    expect(note('limit')).toBe('from weasel');
    expect(screen.queryByRole('button', { name: /again/ })).toBeNull();
  });

  it('writes a value as its field does', () => {
    const store = storeOf(N({ unit: { scale: 1, suffix: 'px' } }), { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    expect(drawForm(store, { option: 'weasel/ui' }).note('limit')).toBe('20px in weasel');
  });

  it('writes a quantity with its unit, given in it or as a number of the base', () => {
    const schema = root({ limit: leaf('quantity', 'Limit', { value: 1, unit: 'mm' }, { scopes: [{ selector: 'where' }], units: METRIC_MM }) });
    const noteOf = (value: unknown) => {
      const { note, unmount } = drawForm(storeOf(schema, { limit: where({ weasel: value, 'weasel/ui': 8 }) }), { option: 'weasel/ui' });
      const said = note('limit');
      unmount();
      return said;
    };
    expect([noteOf({ value: 2, unit: 'cm' }), noteOf(12)]).toEqual(['2cm in weasel', '12mm in weasel']);
  });

  it('names the option alone for a kind with no text for its value', () => {
    const schema = root({ limit: leaf('app-dial', 'Limit', 1, { scopes: [{ selector: 'where' }] }) });
    const store = storeOf(schema, { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    const { note } = drawForm(store, { option: 'weasel/ui', props: { renderers: { 'app-dial': () => <input aria-label="Dial" /> } } });
    expect(note('limit')).toBe('differs from weasel');
    expect(screen.getByRole('button', { name: 'Follow weasel again, Limit' })).toBeInTheDocument();
  });

  it('says whether a value of several fields is as the one behind it', () => {
    const schema = root({ size: leaf('object', 'Size', { w: 1 }, { scopes: [{ selector: 'where' }], children: { w: leaf('number', 'W', 1) } }) });
    const noteOf = (w: number, option?: string) => {
      const { note, unmount } = drawForm(storeOf(schema, { size: where({ weasel: { w } }) }), { option });
      const said = note('size');
      unmount();
      return said;
    };
    expect([noteOf(3, 'weasel'), noteOf(1, 'weasel'), noteOf(3)]).toEqual(['differs from All', 'same as All', 'weasel differs']);
  });

  it('writes a choice by its label, and a switch as on or off', () => {
    const scopes = { scopes: [{ selector: 'where' }] };
    const schema = root({ mode: { ...MODE, ...scopes } as PrefLeaf, on: leaf('boolean', 'On', true, scopes) });
    const { note } = drawForm(storeOf(schema, { mode: where({ weasel: 'light' }), on: where({ weasel: false }) }), { option: 'weasel' });
    expect([note('mode'), note('on')]).toEqual(['Dark in All', 'on in All']);
  });

  it('goes where a row’s value comes from, and where the one behind it is', () => {
    const store = storeOf(N(), { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    const { went, goTo } = drawForm(store, { option: 'weasel/ui/kit' });
    fireEvent.click(screen.getByRole('button', { name: 'weasel/ui' }));
    fireEvent.click(screen.getByRole('button', { name: 'weasel' }));
    goTo({ option: 'skulkr' });
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(went).toEqual([{ option: 'weasel/ui' }, { option: 'weasel' }, { option: undefined }]);
  });

  it('keeps the reset after the control, and leaves the focus on the control once it is gone', async () => {
    const store = storeOf(N(), { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    drawForm(store, { option: 'weasel/ui' });
    const reset = screen.getByRole('button', { name: 'Follow weasel again, Limit' });
    expect(spin().compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    reset.focus();
    await act(async () => { fireEvent.click(reset); });
    expect(spin()).toHaveFocus();
  });

  it('resets to the value the schema gives the option', () => {
    const store = storeOf(N({ scopes: [{ selector: 'where', overrides: { weasel: 2 } }] }), { limit: where({ weasel: 5 }) });
    const { note } = drawForm(store, { option: 'weasel' });
    expect(note('limit')).toBe('2 by default');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to 2, Limit' }));
    expect(spin()).toHaveValue('2');
  });

  it('shows where the value of an option the app leaves out comes from, and goes there', () => {
    const store = storeOf(N({ scopes: [{ selector: 'where', overrides: ['weasel'] }] }), { limit: where({ weasel: 20 }) });
    const { note, slot, went } = drawForm(store, { option: 'weasel/ui' });
    expect(note('limit')).toBe('from weasel');
    expect(within(slot('limit')!).queryByRole('spinbutton')).toBeNull();
    expect(screen.getByLabelText('Limit')).toHaveAccessibleDescription('from weasel');
    fireEvent.click(within(slot('limit')!).getByRole('button', { name: 'weasel' }));
    expect(went).toEqual([{ option: 'weasel' }]);
  });

  it('goes to the shared value as `undefined`', () => {
    const store = storeOf(N({ scopes: [{ selector: 'where', overrides: ['skulkr'] }] }), {});
    const { slot, went, note } = drawForm(store, { option: 'weasel' });
    expect(note('limit')).toBe('from All');
    fireEvent.click(within(slot('limit')!).getByRole('button', { name: 'All' }));
    expect(went).toEqual([{ option: undefined }]);
  });

  it('says a value that is auto comes from the shared one', () => {
    const store = storeOf(N({ auto: { value: 7 } }), {});
    act(() => store.setAuto('limit', true));
    const { note, slot, own } = drawForm(store, { option: 'weasel' });
    expect([note('limit'), own('limit')]).toEqual(['auto, from All', false]);
    expect(within(slot('limit')!).queryByRole('spinbutton')).toBeNull();
    expect(screen.getByLabelText('Limit')).toHaveAccessibleDescription('auto, from All');
  });

  it("names the other selector's option that holds the value", () => {
    const schema = root({ mode: MODE, limit: number('Limit', { scopes: [{ selector: 'mode' }, { selector: 'where' }] }) });
    const store = storeOf(schema, { limit: { $by: 'mode', $in: { dark: 9 }, [PREF_ELSE]: where({ weasel: 5 }) } });
    const { note, slot } = drawForm(store, { option: 'weasel' });
    expect(note('limit')).toBe('from Mode: Dark');
    expect(within(slot('limit')!).queryByRole('spinbutton')).toBeNull();
    expect(screen.getByLabelText('Limit')).toHaveAccessibleDescription('from Mode: Dark');
  });

  it('says what those below hold, up to three, and the rest by number', () => {
    const held = (...ids: string[]) => storeOf(N(), { limit: where(Object.fromEntries(ids.map((id, i) => [id, i]))) });
    const said = (...ids: string[]): string | undefined => {
      const { note, unmount } = drawForm(held(...ids));
      const text = note('limit');
      expect(spin()).toHaveAccessibleDescription(text!);
      unmount();
      return text;
    };
    expect(said('a')).toBe('0 in a');
    expect(said('a', 'b')).toBe('0 in a and 1 in b');
    expect(said('a', 'b', 'c')).toBe('0 in a, 1 in b, and 2 in c');
    expect(said('a', 'b', 'c', 'd', 'e')).toBe('0 in a, 1 in b, 2 in c, and 2 more');
  });

  it('names a row with nothing to say nothing, and names no control twice', () => {
    const { note } = drawForm(storeOf(N()));
    expect(note('limit')).toBeUndefined();
    expect(spin()).toHaveAccessibleName('Limit');
  });

  it('says it of a block leaf, an object, a list, and a renderer of the app’s own', () => {
    const scopes = { scopes: [{ selector: 'where' }] };
    const schema = root({
      block: leaf('app-block', 'Block', 1, { ...scopes, block: true }),
      own: leaf('app-own', 'Own', 1, scopes),
      size: leaf('object', 'Size', { w: 1 }, { ...scopes, children: { w: leaf('number', 'W', 1) } }),
      tags: leaf('list', 'Tags', ['x'], { ...scopes, item: leaf('string', 'Tag', '') }),
    });
    const { note, slot } = drawForm(storeOf(schema), {
      option: 'weasel',
      props: { renderers: { 'app-block': () => <input aria-label="In block" />, 'app-own': () => <input /> } },
    });
    for (const path of ['block', 'own', 'size', 'tags']) expect([path, note(path)]).toEqual([path, 'from All']);
    expect(screen.getByRole('textbox', { name: 'In block' })).toHaveAccessibleDescription('from All');
    expect(screen.getByRole('textbox', { name: 'Own' })).toHaveAccessibleDescription('from All');
    expect(screen.getByRole('group', { name: 'Size' })).toHaveAccessibleDescription('from All');
    expect(within(slot('tags')!).getAllByRole('textbox')[0]).toHaveAccessibleDescription(/from All/);
  });

  it('says nothing of an action, which holds no value, and draws it at All alone', () => {
    const run = vi.fn();
    const schema = root({ limit: number('Limit'), go: leaf('action', 'Clear', undefined, { run }) });
    const { note, slot, goTo } = drawForm(storeOf(schema, { limit: where({ weasel: 5 }) }));
    expect([note('limit'), note('go')]).toEqual(['5 in weasel', undefined]);
    expect(within(slot('go')!).getByRole('button', { name: 'Clear' })).not.toHaveAccessibleDescription();
    goTo({ option: 'weasel' });
    expect(slot('go')).toBeNull();
  });

  it("marks a bar's cell, and gives it the note as its tooltip and description", () => {
    const schema = { ...root({ limit: number('Limit') }), as: 'bar' } as PrefGroup;
    const { slot, own } = drawForm(storeOf(schema), { option: 'weasel' });
    expect(own('limit')).toBe(false);
    expect(slot('limit')).toHaveAttribute('title', 'from All');
    expect(within(slot('limit')!).getByRole('spinbutton')).toHaveAccessibleDescription('from All');
  });

  it("says it of a heading's control", () => {
    const schema = root({ g: { name: 'Gate', children: { on: leaf('boolean', 'On', true, { scopes: [{ selector: 'where' }], heading: true }), limit: number('Limit') } } });
    const { slot, own } = drawForm(storeOf(schema), { option: 'weasel' });
    expect(own('g.on')).toBe(false);
    expect(within(slot('g.on')!).getByRole('checkbox')).toHaveAccessibleDescription('from All');
  });
});

describe('editing at a scope', () => {
  it('an edit on a following row writes at the scope', () => {
    const store = storeOf(N(), { limit: where({ weasel: 20 }) });
    const { note } = drawForm(store, { option: 'weasel/ui' });
    type(spin(), '6');
    expect(store.stored()).toEqual({ limit: where({ weasel: 20, 'weasel/ui': 6 }) });
    expect(note('limit')).toBe('20 in weasel');
  });

  it('the reset follows again', () => {
    const store = storeOf(N(), { limit: where({ weasel: 20, 'weasel/ui': 8 }) });
    drawForm(store, { option: 'weasel/ui' });
    fireEvent.click(screen.getByRole('button', { name: 'Follow weasel again, Limit' }));
    expect(store.stored()).toEqual({ limit: where({ weasel: 20 }) });
    expect(spin()).toHaveValue('20');
  });

  it("at All the reset keeps every option's own value", () => {
    const store = storeOf(N(), { limit: where({ weasel: 20 }, 9) });
    drawForm(store);
    fireEvent.click(screen.getByRole('button', { name: 'Reset Limit' }));
    expect(store.stored()).toEqual({ limit: where({ weasel: 20 }) });
    expect(spin()).toHaveValue('40');
  });

  it("a held row can't be edited, and a heading's reset skips it", () => {
    const schema = root({
      g: { name: 'Gate', resettable: true, children: { own: number('Own'), limit: number('Limit', { scopes: [{ selector: 'where', overrides: ['weasel'] }] }) } },
    });
    const store = storeOf(schema, { g: undefined, 'g.own': where({ 'weasel/ui': 3 }), 'g.limit': where({ weasel: 20 }) });
    const { slot } = drawForm(store, { option: 'weasel/ui' });
    expect(within(slot('g.limit')!).queryByRole('spinbutton')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Gate' }));
    expect(store.stored()).toEqual({ g: { limit: where({ weasel: 20 }) } });
  });

  it('a held row tells a renderer of the app’s own it is disabled, at any depth, and draws the kit’s own controls as readouts', () => {
    const closed = { scopes: [{ selector: 'where', overrides: ['weasel'] }] };
    const dial = leaf('app-dial', 'Dial', 1, closed);
    const schema = root({
      dial, open: leaf('app-dial', 'Open', 1, { scopes: [{ selector: 'where' }] }),
      size: leaf('object', 'Size', { w: 1, d: 2 }, { ...closed, children: { w: leaf('number', 'W', 1), d: leaf('app-dial', 'D', 2) } }),
    });
    const told = new Map<string, unknown[]>();
    const renderer = (ctx: LeafContext) => {
      told.set(ctx.pref.name, [ctx.disabled, ctx.disabledAt?.('any')]);
      return <button type="button" disabled={ctx.disabled} onClick={() => ctx.setValue(7)}>{`Turn ${ctx.pref.name}`}</button>;
    };
    const store = storeOf(schema);
    const { slot, goTo } = drawForm(store, { option: 'weasel/ui', props: { renderers: { 'app-dial': renderer } } });
    expect([told.get('Dial'), told.get('D')?.[0], told.get('Open')?.[0]]).toEqual([[true, true], true, false]);
    expect(within(slot('size')!).queryByRole('spinbutton')).toBeNull();
    fireEvent.click(within(slot('dial')!).getByText('Turn Dial'));
    expect(store.stored()).toEqual({});
    goTo({ option: 'weasel' });
    expect([told.get('Dial')?.[0], told.get('D')?.[0]]).toEqual([false, false]);
  });

  it('disabled and readOnly forms offer no reset, and the differing names still navigate', () => {
    const store = storeOf(root({ limit: number('Limit') }), { limit: where({ weasel: 20 }, 9) });
    for (const held of [{ disabled: true }, { readOnly: true }]) {
      const { went, unmount } = drawForm(store, { props: held });
      expect(screen.queryByRole('button', { name: /Reset/ })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'weasel' }));
      expect(went).toEqual([{ option: 'weasel' }]);
      unmount();
    }
  });
});

describe('going to a scope a row names', () => {
  it('a differing name is a button that calls onScopeChange', () => {
    const store = storeOf(N(), { limit: where({ a: 1, b: 2 }) });
    const { went, goTo } = drawForm(store);
    fireEvent.click(screen.getByRole('button', { name: 'b' }));
    goTo({ option: undefined });
    fireEvent.keyDown(screen.getByRole('button', { name: 'a' }), { key: 'Enter' });
    expect(went).toEqual([{ option: 'b' }, { option: 'a' }]);
  });

  it('four or more open a menu of the rest', () => {
    const store = storeOf(N(), { limit: where({ a: 1, b: 2, c: 3, d: 4, e: 5 }) });
    const { went } = drawForm(store);
    const more = screen.getByRole('button', { name: '2 more' });
    expect(more).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(more);
    expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['4 in d', '5 in e']);
    fireEvent.click(screen.getByRole('menuitem', { name: '5 in e' }));
    expect(went).toEqual([{ option: 'e' }]);
  });

  it('is plain text with no `onScopeChange`', () => {
    const { note, slot } = drawForm(storeOf(N(), { limit: where({ a: 1, b: 2, c: 3, d: 4, e: 5 }) }), { fixed: true });
    expect(note('limit')).toBe('1 in a, 2 in b, 3 in c, and 2 more');
    expect(within(slot('limit')!).queryByRole('button', { name: /^[a-e]$|more/ })).toBeNull();
  });

  it('a press on a name does not press the control beside it', () => {
    const schema = root({ on: leaf('boolean', 'On', false, { scopes: [{ selector: 'where' }] }) });
    const store = storeOf(schema, { on: where({ a: true }) });
    drawForm(store);
    fireEvent.click(screen.getByRole('button', { name: 'a' }));
    expect(store.stored()).toEqual({ on: where({ a: true }) });
  });
});

describe('what is drawn at a scope', () => {
  it("prefs that don't vary are drawn only at All", () => {
    const run = vi.fn();
    const schema = root({
      theme: leaf('string', 'Theme', 'x'),
      limit: number('Limit'),
      loose: { name: 'Loose', children: { a: leaf('number', 'A', 1), words: leaf('label', 'Words', undefined) } },
      kept: { name: 'Kept', children: { words: leaf('label', 'Kept words', undefined), go: leaf('action', 'Go', undefined, { run }), b: number('B') } },
    });
    const { slot, goTo } = drawForm(storeOf(schema));
    const drawn = () => ['theme', 'limit', 'loose.a', 'loose.words', 'kept.words', 'kept.go', 'kept.b'].filter((path) => slot(path));
    expect(drawn()).toHaveLength(7);
    goTo({ option: 'weasel' });
    expect(drawn()).toEqual(['limit', 'kept.words', 'kept.b']);
    expect(screen.queryByText('Loose')).toBeNull();
  });

  it('keeps a group the schema left empty where the form shows those, and not one the scope emptied', () => {
    const schema = root({ limit: number('Limit'), bare: { name: 'Bare', children: {} }, loose: { name: 'Loose', children: { a: leaf('number', 'A', 1) } } });
    drawForm(storeOf(schema), { option: 'weasel', props: { showEmpty: true } });
    expect(screen.getByText('Bare')).toBeInTheDocument();
    expect(screen.queryByText('Loose')).toBeNull();
  });

  it("an alias row shows its target's scope", () => {
    const schema = root({ limit: number('Limit'), same: { kind: 'alias', name: 'Same', description: '', default: undefined, of: 'limit' } as unknown as PrefLeaf, theme: leaf('string', 'Theme', 'x'), other: { kind: 'alias', name: 'Other', description: '', default: undefined, of: 'theme' } as unknown as PrefLeaf });
    const { note, slot } = drawForm(storeOf(schema, { limit: where({ weasel: 20 }) }), { option: 'weasel/ui' });
    expect(note('same')).toBe('from weasel');
    expect(slot('other')).toBeNull();
  });

  it("split rows leave out the form's selector", () => {
    const schema = root({
      mode: MODE,
      both: number('Both', { scopes: [{ selector: 'where' }, { selector: 'mode' }] }),
      one: number('One'),
    });
    const store = storeOf(schema, { both: where({ weasel: { $by: 'mode', $in: { dark: 3 } } }), one: where({ weasel: 5 }) });
    const { slot } = drawForm(store, { option: 'weasel' });
    expect(within(slot('one')!).queryByRole('button', { name: /by/ })).toBeNull();
    fireEvent.click(within(slot('both')!).getByRole('button', { name: 'Both by Mode' }));
    expect(screen.getByRole('spinbutton', { name: 'Both, Dark' })).toHaveValue('3');
    type(screen.getByRole('spinbutton', { name: 'Both, Light' }), '4');
    expect(store.stored()).toEqual({ both: where({ weasel: { $by: 'mode', $in: { dark: 3, light: 4 } } }), one: where({ weasel: 5 }) });
  });

  describe('a split row’s values, below an outer selector', () => {
    const schema = (extra: object = {}, kind = 'number') => root({ mode: MODE, limit: leaf(kind, 'Limit', 40, { scopes: [{ selector: 'mode' }, { selector: 'where' }], ...extra }) });
    const rows = () => within(screen.getByRole('group', { name: 'Limit by Mode' }));
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Limit by Mode' }));
    const held = { $by: 'mode', $in: { dark: 9 }, [PREF_ELSE]: where({ weasel: 5 }, 40) };

    it('are readouts where an edit would be every option’s', () => {
      const store = storeOf(schema(), { mode: 'light', limit: held });
      const { slot } = drawForm(store, { option: 'weasel' });
      expect(within(slot('limit')!).getByRole('spinbutton', { name: 'Limit' })).toHaveValue('5');
      open();
      expect(rows().queryAllByRole('spinbutton')).toEqual([]);
      expect([rows().getByText('9'), rows().getByText('5')]).toHaveLength(2);
    });

    it('are edited each where it can be, though the row be held', () => {
      const store = storeOf(schema(), { limit: { ...held, $in: { dark: where({ weasel: 3 }, 9) } } });
      const { slot } = drawForm(store, { option: 'weasel' });
      open();
      expect(within(slot('limit')!).queryByRole('spinbutton', { name: 'Limit' })).toBeNull();
      expect(rows().getAllByRole('spinbutton').map((el) => el.getAttribute('aria-label'))).toEqual(['Limit, Dark']);
      type(rows().getByRole('spinbutton', { name: 'Limit, Dark' }), '77');
      expect(store.stored()).toEqual({ limit: { ...held, $in: { dark: where({ weasel: 77 }, 9) } } });
      act(() => { store.set('limit', { ...held, $in: { dark: 9 } } as never); });
      expect(rows().queryAllByRole('spinbutton')).toEqual([]);
    });

    it('tell a renderer of the app’s own, which draws each', () => {
      const store = storeOf(schema({}, 'app-dial'), { limit: { ...held, $in: { dark: where({ weasel: 3 }, 9) } } });
      const dial = (ctx: LeafContext) => <input aria-label={`dial ${ctx.pref.name}`} disabled={ctx.disabled} />;
      drawForm(store, { option: 'weasel', props: { renderers: { 'app-dial': dial } } });
      open();
      expect(rows().getAllByRole<HTMLInputElement>('textbox').map((el) => [el.getAttribute('aria-label'), el.disabled]))
        .toEqual([['dial Limit, Dark', false], ['dial Limit, Light', true]]);
    });
  });

  it("showIf judges the scope's values, and the selector's current option", () => {
    const schema = root({
      mode: MODE,
      on: leaf('boolean', 'On', false, { scopes: [{ selector: 'where' }] }),
      a: number('A', { showIf: { path: 'on', is: true } }),
      b: number('B', { showIf: { path: 'mode', is: 'light' } }),
    });
    const { slot, goTo } = drawForm(storeOf(schema, { mode: 'light', on: where({ weasel: true }) }), { option: 'skulkr' });
    expect([slot('a') !== null, slot('b') !== null]).toEqual([false, true]);
    goTo({ option: 'weasel' });
    expect(slot('a')).not.toBeNull();
  });
});

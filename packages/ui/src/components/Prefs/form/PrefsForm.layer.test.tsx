import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PREF_ELSE, type PrefLeaf } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsDialog } from '../index';
import { drawForm, layeredOf, number, root, where } from './scoped.fixture';

const N = (extra: object = {}) => root({ limit: number('Limit', { scopes: [], ...extra }) });
const S = () => root({ limit: number('Limit') });
const spin = (name = 'Limit') => screen.getByRole<HTMLInputElement>('spinbutton', { name });
const flat = { scoped: false };
const MODE = { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] } as PrefLeaf;

describe('what a row says of its layer', () => {
  it('gives an own value the layer behind it', () => {
    const { note, own } = drawForm(layeredOf(N(), { user: { limit: 4 }, shipped: { limit: 2 } }), { ...flat, layer: 'user' });
    expect([note('limit'), own('limit')]).toEqual(['2 in Shipped', true]);
    expect(spin()).toHaveAccessibleDescription('2 in Shipped');
  });

  it('says nothing of an own value where only the schema is behind it', () => {
    const { note, own } = drawForm(layeredOf(N(), { user: { limit: 4 } }), { ...flat, layer: 'user' });
    expect([note('limit'), own('limit')]).toEqual([undefined, true]);
    expect(spin()).not.toHaveAccessibleDescription();
  });

  it('names the layer a value comes from, and says nothing where that is the schema', () => {
    const schema = root({ limit: number('Limit', { scopes: [] }), rest: number('Rest', { scopes: [] }) });
    const { note, own } = drawForm(layeredOf(schema, { shipped: { limit: 2 } }), { ...flat, layer: 'user' });
    expect([note('limit'), own('limit')]).toEqual(['from Shipped', false]);
    expect(spin()).toHaveAccessibleDescription('from Shipped');
    expect([note('rest'), own('rest')]).toEqual([undefined, false]);
  });

  it('names the layer and the option where both say where a value comes from', () => {
    const store = layeredOf(S(), { shipped: { limit: where({ weasel: 2 }) } });
    const { note, own } = drawForm(store, { layer: 'user', option: 'weasel/ui' });
    expect([note('limit'), own('limit')]).toEqual(['from Shipped, weasel', false]);
    expect(spin()).toHaveAccessibleDescription('from Shipped, weasel');
  });

  it('names the layer whose value is in force, which is a button that goes there', async () => {
    const user = userEvent.setup();
    const store = layeredOf(N(), { project: { limit: 3 }, user: { limit: 4 } });
    const { note, slot, went, goTo } = drawForm(store, { ...flat, layer: 'user' });
    expect(note('limit')).toBe('not used: 3 in Project');
    expect(spin()).toHaveValue('4');
    expect(slot('limit')).toHaveAttribute('data-pref-unused');
    expect(spin()).toHaveAccessibleDescription('not used: 3 in Project');
    await user.click(screen.getByRole('button', { name: 'Project' }));
    expect(spin()).toHaveValue('3');
    goTo({ layer: 'user' });
    act(() => screen.getByRole('button', { name: 'Project' }).focus());
    await user.keyboard('{Enter}');
    expect(went).toEqual([{ layer: 'project' }, { layer: 'project' }]);
  });

  it('is plain text with no `onLayerChange`', () => {
    const store = layeredOf(N(), { project: { limit: 3 }, user: { limit: 4 } });
    const { note } = drawForm(store, { ...flat, layer: 'user', fixed: true });
    expect(note('limit')).toBe('not used: 3 in Project');
    expect(screen.queryByRole('button', { name: 'Project' })).toBeNull();
  });

  it('says a scope’s own value, its reset, and the nearer layer’s together', () => {
    const store = layeredOf(S(), { project: { limit: where({ 'weasel/ui': 3 }) }, user: { limit: where({ weasel: 5, 'weasel/ui': 4 }) } });
    const { note } = drawForm(store, { layer: 'user', option: 'weasel/ui' });
    expect(note('limit')).toBe('not used: 3 in Project · 5 in weasel');
    expect(screen.getByRole('button', { name: 'Follow weasel again, Limit' })).toBeInTheDocument();
  });

  it('says it of the row’s neighbors in a bar', () => {
    const schema = root({ bar: { name: 'Bar', as: 'bar', children: { limit: number('Limit', { scopes: [] }) } } });
    const { container } = drawForm(layeredOf(schema, { shipped: { 'bar.limit': 2 } }), { ...flat, layer: 'user' });
    expect(container.querySelector('[data-pref-path="bar.limit"]')).toHaveAttribute('title', 'from Shipped');
    expect(spin()).toHaveAccessibleDescription('from Shipped');
  });

  it('goes back to what is behind on a reset', () => {
    const store = layeredOf(N(), { user: { limit: 4 }, shipped: { limit: 2 } });
    const { note } = drawForm(store, { ...flat, layer: 'user' });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Limit' }));
    expect(store.holding('limit')).toEqual(['shipped']);
    expect(note('limit')).toBe('from Shipped');
  });
});

describe('a row the layer cannot be written for', () => {
  it.each([
    ['a nearer layer', { project: { limit: 3 }, user: { limit: 4 } }, 'project', 'user', 'Project', '3'],
    ['a layer behind', { user: { limit: 4 }, shipped: { limit: 2 } }, 'shipped', 'project', 'Shipped', '2'],
  ])('is disabled by a lock of %s, showing the value in force', (_, held, by, layer, label, value) => {
    const store = layeredOf(N(), held, by === 'shipped' ? ['limit'] : []);
    if (by === 'project') store.lock('limit', { layer: by });
    const { note, slot, own } = drawForm(store, { ...flat, layer });
    expect(spin()).toHaveAttribute('aria-disabled', 'true');
    expect(spin()).toHaveValue(value);
    expect(note('limit')).toBe(`locked by ${label}`);
    expect(slot('limit')!.querySelector('[data-pref-note] svg')).not.toBeNull();
    expect(spin()).toHaveAccessibleDescription(`locked by ${label}`);
    expect(own('limit')).toBe(false);
    expect(within(slot('limit')!).queryByRole('button', { name: /^Reset/ })).toBeNull();
  });

  it('goes to the nearer layer that locks it, and to no layer behind', () => {
    const store = layeredOf(N(), { project: { limit: 3 }, user: { limit: 4 } });
    store.lock('limit', { layer: 'project' });
    const { went, unmount } = drawForm(store, { ...flat, layer: 'user' });
    fireEvent.click(screen.getByRole('button', { name: 'Project' }));
    expect(went).toEqual([{ layer: 'project' }]);
    unmount();
    drawForm(layeredOf(N(), { shipped: { limit: 2 } }, ['limit']), { ...flat, layer: 'user' });
    expect(screen.queryByRole('button', { name: 'Shipped' })).toBeNull();
  });

  it('names a lock with a scope too', () => {
    const store = layeredOf(S(), { project: { limit: where({ weasel: 3 }) } });
    store.lock('limit', { layer: 'project' });
    const { note } = drawForm(store, { layer: 'user', option: 'weasel/ui' });
    expect(note('limit')).toBe('locked by Project');
    expect(spin()).toHaveValue('3');
    expect(spin()).toHaveAttribute('aria-disabled', 'true');
  });

  it('is left alone by a heading’s reset', () => {
    const schema = root({ g: { name: 'Gate', resettable: true, children: { a: number('A', { scopes: [] }), b: number('B', { scopes: [] }) } } });
    const store = layeredOf(schema, { project: { 'g.a': 1 }, user: { 'g.a': 4, 'g.b': 5 } });
    store.lock('g.a', { layer: 'project' });
    drawForm(store, { ...flat, layer: 'user' });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Gate' }));
    expect(store.holding('g.a')).toEqual(['project', 'user']);
    expect(store.holding('g.b')).toEqual([]);
  });

  it('says of a layer that takes no writes that it can’t be changed', () => {
    const { note } = drawForm(layeredOf(N(), { shipped: { limit: 2 } }), { ...flat, layer: 'shipped' });
    expect(note('limit')).toBe("Shipped can't be changed here");
    expect(spin()).toHaveAccessibleDescription("Shipped can't be changed here");
    expect(spin()).toHaveAttribute('aria-disabled', 'true');
  });

  it('says of a layer with nothing in it that it isn’t open', () => {
    const store = layeredOf(N(), { user: { limit: 4 } });
    store.setLayer('project', undefined);
    const { note } = drawForm(store, { ...flat, layer: 'project' });
    expect(note('limit')).toBe("from User · Project isn't open");
    expect(spin()).toHaveAccessibleDescription("Project isn't open from User");
  });

  it('comes before the schema’s own reason, and a disabled form’s rows still say it', () => {
    const store = layeredOf(N({ disabledReason: 'not now', enableIf: { any: [] } }), { project: { limit: 3 } });
    store.lock('limit', { layer: 'project' });
    const { note } = drawForm(store, { ...flat, layer: 'user', props: { disabled: true } });
    expect(note('limit')).toBe('locked by Project');
    expect(spin()).toHaveAccessibleDescription('locked by Project');
  });

  it('is not drawn where the layer may not hold it, nor a group that leaves empty', () => {
    const schema = root({
      mine: { name: 'Mine', children: { only: number('Only', { scopes: [], layers: ['user'] }) } },
      limit: number('Limit', { scopes: [] }),
    });
    const { slot, goTo } = drawForm(layeredOf(schema), { ...flat, layer: 'project' });
    expect(slot('mine.only')).toBeNull();
    expect(screen.queryByText('Mine')).toBeNull();
    expect(slot('limit')).not.toBeNull();
    goTo({ layer: 'user' });
    expect(slot('mine.only')).not.toBeNull();
  });
});

describe('a value another selector holds, in a layer behind', () => {
  it('says where the value comes from, and what holds it', () => {
    const schema = root({ mode: MODE, limit: number('Limit', { scopes: [{ selector: 'mode' }, { selector: 'where' }] }) });
    const store = layeredOf(schema, { user: { limit: { $by: 'mode', $in: { dark: where({ skulkr: 3 }) } } }, shipped: { limit: 9 } });
    const { note } = drawForm(store, { layer: 'user', option: 'weasel' });
    expect(note('limit')).toBe('from Shipped · Mode: Dark');
    expect(within(document.body).queryByRole('spinbutton', { name: 'Limit' })).toBeNull();
  });

  it('says so too where the layer holds a value of its own that is hidden here', () => {
    const schema = root({ mode: MODE, limit: number('Limit', { scopes: [{ selector: 'mode' }, { selector: 'where' }] }) });
    const user = { limit: { $by: 'mode', $in: { dark: where({ skulkr: 3 }) }, [PREF_ELSE]: where({ weasel: 5 }) } };
    const noteIn = (held: Parameters<typeof layeredOf>[1]) => {
      const { note, unmount } = drawForm(layeredOf(schema, held), { layer: 'user', option: 'weasel' });
      const said = note('limit');
      unmount();
      return said;
    };
    expect(noteIn({ user, shipped: { limit: 9 } })).toBe('from Shipped · Mode: Dark');
    expect(noteIn({ user })).toBe('Mode: Dark');
    expect(noteIn({ user: { limit: { ...user.limit, $in: { dark: 4 } } }, shipped: { limit: 9 } })).toBe('from Mode: Dark');
  });
});

describe('conditions', () => {
  it('read the options in force, not the ones the form’s layer holds', () => {
    const schema = root({ mode: MODE, split: number('Split', { scopes: [{ selector: 'mode' }] }), limit: number('Limit', { scopes: [], showIf: { path: 'mode', is: 'light' } }) });
    const store = layeredOf(schema, { project: { mode: 'light' }, user: { mode: 'dark' } });
    const { slot } = drawForm(store, { ...flat, layer: 'user' });
    expect(slot('limit')).not.toBeNull();
  });
});

describe('PrefsDialog', () => {
  it('hands the scope, the layer, and both switches to its form', async () => {
    const user = userEvent.setup();
    const went: unknown[] = [];
    const store = layeredOf(S(), { project: { limit: where({ weasel: 3 }) }, user: { limit: where({ weasel: 5, 'weasel/ui': 4 }) } });
    function App() {
      const { form } = usePrefsState(store, { scope: { selector: 'where', option: 'weasel', label: (id) => id }, layer: 'user' });
      return <PrefsDialog {...form} open onOpenChange={() => {}} onScopeChange={(to) => went.push(to)} onLayerChange={(to) => went.push(to)} />;
    }
    renderWithIcons(<App />);
    expect(document.querySelector('[data-pref-note]')).toHaveTextContent('not used: 3 in Project · 40 in All · 4 in weasel/ui');
    await user.click(screen.getByRole('button', { name: 'Project' }));
    await user.click(screen.getByRole('button', { name: 'weasel/ui' }));
    expect(went).toEqual(['project', 'weasel/ui']);
  });
});

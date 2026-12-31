import { createMemoryAdapter } from '@weasel-js/labkit';
import { resolveBindingOverrides, type Action, type BindingOverrides, type ActionsRegistry } from '@weasel-js/routing';
import { ActionsProvider, useAction, useActionsRegistry } from '@weasel-js/routing/react';
import { formatShortcut, type GestureSpec } from '@weasel-js/gestures';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it } from 'vitest';
import type { IndexEntry } from '../../story/types';
import { installResizeObserver } from '../labHarness';
import { Workshop } from '../Workshop';
import { describeBinding, useKeyRows } from './KeysPanel';
import { keyRows } from './keyRows';

installResizeObserver();

const entry: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };

afterEach(() => {
  registry = null;
  history.replaceState(null, '', '/');
});

let registry: ActionsRegistry | null = null;
function GrabRegistry() {
  const here = useActionsRegistry();
  registry ??= here;
  return null;
}
const grab = { id: 'grab-registry', region: 'header', render: () => <GrabRegistry /> } as const;
const rebind = (overrides: BindingOverrides) => act(() => void registry!.overrideBindings(overrides));
const altKey = (key: string) => ({ kind: 'key', key, mods: { alt: true } }) as const;
const live = () => screen.getByRole('group', { name: 'Keys' });
const chipsOf = (_panel: HTMLElement, label: string) => rowOf(live(), label)?.querySelector('.fg-keys__chips')?.textContent;

async function mount() {
  location.hash = '#/x--a';
  const view = renderWithIcons(
    <Workshop index={[entry]} frameUrl="/frame.html" storage={createMemoryAdapter()} config={{ labChrome: [grab] }} />,
  );
  await screen.findByRole('region', { name: /^Trial / });
  return { ...view, body: view.container.querySelector('.lk-lab__body')! };
}

function tap(target: Element, init: KeyboardEventInit) {
  act(() => {
    fireEvent.keyDown(target, init);
    fireEvent.keyUp(target, init);
  });
}

async function openPanel() {
  fireEvent.click(await screen.findByRole('button', { name: 'Keys panel' }));
  return screen.findByRole('group', { name: 'Keys' });
}

const rowOf = (panel: HTMLElement, label: string) =>
  Array.from(panel.querySelectorAll<HTMLElement>('.fg-keys__row')).find(
    (row) => row.querySelector('.fg-keys__label')?.textContent === label,
  )!;

describe('describeBinding', () => {
  it('words a gesture that is not a keystroke', () => {
    const word = (spec: unknown) => describeBinding(spec as GestureSpec);
    expect(word({ kind: 'wheel' })).toBe('Scroll');
    expect(word({ kind: 'hover' })).toBe('Hover');
    expect(word({ kind: 'drag' })).toBe('Drag');
    expect(word({ kind: 'click' })).toBe('Click');
    expect(word({ kind: 'keyHeld', key: 'Space' })).toMatch(/^Hold /);
  });

  it('names a key bound with Ctrl as such, which no chip draws', () => {
    const word = (spec: unknown) => describeBinding(spec as GestureSpec);
    expect(word({ kind: 'key', key: '1', mods: { ctrl: true } })).toBe('Ctrl-1');
    expect(word({ kind: 'keyHeld', key: '1', mods: { ctrl: true } })).toBe('Hold Ctrl-1');
  });

  it('words a pointer gesture with the modifiers it needs and the direction it takes', () => {
    const word = (spec: unknown) => describeBinding(spec as GestureSpec);
    expect(word({ kind: 'click', mods: { shift: true } })).toBe('Shift-click');
    expect(word({ kind: 'wheel', mods: { alt: true } })).not.toBe(word({ kind: 'wheel' }));
    expect(word({ kind: 'wheel', direction: 'up' })).toBe('Scroll up');
    expect(word({ kind: 'wheel', direction: 'down' })).toBe('Scroll down');
  });
});

const early: Action = {
  id: 'early.go', label: 'Go early', group: 'test',
  defaultBinding: { kind: 'key', key: 'g' },
  invoker: { timing: 'immediate', run: () => {} },
};

describe('useKeyRows', () => {
  it('lists an action a sibling registered before the panel subscribed', () => {
    function Registrant() {
      useAction(early);
      return null;
    }
    function Rows() {
      return <ul>{useKeyRows().map((r) => <li key={r.id}>{r.label}</li>)}</ul>;
    }
    // The sibling's effect registers before the panel's own effect runs, after the panel rendered its list.
    render(<ActionsProvider><Registrant /><Rows /></ActionsProvider>);
    expect(screen.getByText('Go early')).toBeInTheDocument();
  });
});

describe('the keys panel', () => {
  it('lists every lab action with its keys, the loupe’s included, and a pointer-only binding by its gesture', async () => {
    await mount();
    const panel = await openPanel();
    // The form `formatShortcut` draws for a keymap binding, never the bare key.
    await waitFor(() => expect(rowOf(panel, 'Add lens')).toHaveTextContent('Loupe ▸ L'));
    expect(rowOf(panel, 'Add lens').textContent).not.toBe('Add lensL');
    expect(rowOf(panel, 'Follow the pointer')).toHaveTextContent('Hover');
  });

  it('gives no two lab actions the same key', async () => {
    const { body } = await mount();
    tap(body, { code: 'KeyL', key: 'l', altKey: true });
    tap(body, { code: 'KeyL', key: 'l' });
    const panel = await openPanel();
    await waitFor(() => expect(rowOf(panel, 'Add lens')).toBeDefined());
    const keys = Array.from(panel.querySelectorAll('.fg-keys__chip:not(.fg-keys__chip--gesture)'), (c) => c.textContent);
    expect(keys.length).toBeGreaterThan(10);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  it('opens on Alt+Slash', async () => {
    const { body } = await mount();
    expect(screen.queryByRole('group', { name: 'Keys' })).toBeNull();
    tap(body, { code: 'Slash', key: '/', altKey: true });
    await screen.findByRole('group', { name: 'Keys' });
    tap(body, { code: 'Slash', key: '/' });
    expect(screen.getByRole('group', { name: 'Keys' })).toBeInTheDocument();
  });

  it('shows a plain action’s rebound key, and nothing for a removed one', async () => {
    await mount();
    const panel = await openPanel();
    expect(chipsOf(panel, 'Toggle the keys panel')).toMatch(/\//);
    rebind({ 'forge.keys.toggle': altKey('k') });
    await waitFor(() => expect(chipsOf(panel, 'Toggle the keys panel')).toMatch(/K/));
    expect(chipsOf(panel, 'Toggle the keys panel')).not.toMatch(/\//);
    rebind({ 'forge.keys.toggle': null });
    await waitFor(() => expect(rowOf(live(), 'Toggle the keys panel')).toBeUndefined());
  });

  it('shows a keymap key’s rebound key behind its leader, and a rebound leader on its own row', async () => {
    await mount();
    const panel = await openPanel();
    await waitFor(() => expect(chipsOf(panel, 'Add lens')).toMatch(/^Loupe ▸ L$/));
    rebind({ 'loupe.add': { kind: 'key', key: 'a' }, 'keymap.loupe.leader': altKey('j') });
    await waitFor(() => expect(chipsOf(panel, 'Add lens')).toMatch(/^Loupe ▸ A$/));
    expect(chipsOf(panel, 'Open Loupe keys')).toMatch(/J/);
    expect(chipsOf(panel, 'Open Loupe keys')).not.toMatch(/L/);
  });

  it('keeps a keymap key behind its keymap when the leader is unbound', async () => {
    await mount();
    const panel = await openPanel();
    rebind({ 'keymap.loupe.leader': null });
    await waitFor(() => expect(rowOf(live(), 'Open Loupe keys')).toBeUndefined());
    expect(chipsOf(panel, 'Add lens')).toMatch(/^Loupe ▸ L$/);
  });

  it('keeps a keymap action rebound to a key no chip can draw', async () => {
    await mount();
    const panel = await openPanel();
    rebind({ 'loupe.add': { kind: 'key', key: 'a', mods: { ctrl: true } } });
    await waitFor(() => expect(chipsOf(panel, 'Add lens')).toBe('Loupe ▸ Ctrl-A'));
  });
});

describe('keyRows', () => {
  const go: Action = { id: 'x.go', label: 'Go', group: 'test', invoker: { timing: 'immediate', run: () => {} } };

  it('lists a key an installed entry binds to an action that binds none itself', () => {
    const rows = keyRows([go], [], undefined, [{ id: 'x', bindings: [{ actionId: 'x.go', spec: { kind: 'key', key: 'k' } }] }]);
    expect(rows).toEqual([{ id: 'x.go', label: 'Go', group: 'test', keys: ['K'], others: [] }]);
  });

  it('gives a keystroke chip for each key one binding names', () => {
    const del = { ...go, defaultBinding: { kind: 'key', key: ['Delete', 'Backspace'] } } as Action;
    const chip = (key: string) => formatShortcut({ key, mod: false, alt: false, shift: false });
    expect(keyRows([del], [])[0]).toMatchObject({ keys: [chip('Delete'), chip('Backspace')], others: [] });
    const rows = keyRows([go], [], undefined, [{ id: 'x', bindings: [{ actionId: 'x.go', spec: { kind: 'key', key: ['Delete', 'Backspace'] } }] }]);
    expect(rows[0]).toMatchObject({ keys: [chip('Delete'), chip('Backspace')], others: [] });
  });

  it('puts a held key among the gestures, an installed entry’s or a keymap’s alike', () => {
    const held = { kind: 'keyHeld', key: 's', mods: { alt: true } } as const;
    const ambient = keyRows([go], [], undefined, [{ id: 'x', bindings: [{ actionId: 'x.go', spec: held }] }]);
    expect(ambient[0]!.keys).toEqual([]);
    expect(ambient[0]!.others).toEqual([describeBinding(held)]);
    expect(ambient[0]!.others[0]).toMatch(/^Hold /);
    const def = { id: 'loupe', label: 'Loupe', leader: [{ kind: 'key', key: 'l' }], bindings: [{ actionId: 'x.go', spec: held }] } as const;
    expect(keyRows([go], [def])[0]).toMatchObject({ keys: [], others: [`Loupe ▸ ${describeBinding(held)}`] });
  });

  it('gives a held binding one chip per key it names', () => {
    const held: GestureSpec = { kind: 'keyHeld', key: ['p', 'q'] };
    const rows = keyRows([go], [], undefined, [{ id: 'x', bindings: [{ actionId: 'x.go', spec: held }] }]);
    expect(rows[0]!.others).toEqual([describeBinding({ kind: 'keyHeld', key: 'p' }), describeBinding({ kind: 'keyHeld', key: 'q' })]);
  });

  it('leaves out the plain Escape a keymap binding’s override names, which closes the keymap instead', () => {
    const def = { id: 'loupe', label: 'Loupe', leader: [{ kind: 'key', key: 'l' }], bindings: [{ actionId: 'x.go', spec: { kind: 'key', key: '2' } }] } as const;
    expect(keyRows([go], [def], resolveBindingOverrides([{ 'loupe#0': { kind: 'keyHeld', key: 'Escape' } }]))).toEqual([]);
    const rows = keyRows([go], [def], resolveBindingOverrides([{ 'loupe#0': { kind: 'keyHeld', key: ['Escape', 'p'] } }]));
    expect(rows[0]).toMatchObject({ keys: [], others: [`Loupe ▸ ${describeBinding({ kind: 'keyHeld', key: 'p' })}`] });
  });
});

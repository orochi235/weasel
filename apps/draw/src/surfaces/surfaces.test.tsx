import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { Action } from '@weasel-js/routing';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { CommandBar } from '../CommandBar';
import { drawPrefs } from '../prefs';
import { RightSidebar } from '../RightSidebar';
import { StripDock } from './StripSurfaces';
import { renderWithIcons } from '../testIcons';

// Same in-memory Storage shim as prefs.test.ts: jsdom 26 + Node 26 can
// leave `window.localStorage` undefined.
beforeAll(() => {
  if (typeof window !== 'undefined' && !window.localStorage) {
    const store = new Map<string, string>();
    const fakeStorage: Storage = {
      get length() { return store.size; },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => { store.delete(k); },
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fakeStorage });
  }
});

const action = (id: string, label: string, group: string): Action => ({
  id, label, group, invoker: { timing: 'immediate', run: () => {} },
});

const ACTIONS = [
  action('join', 'Join', 'path'),
  action('averageAnchors', 'Average', 'anchors'),
  action('union', 'Unite', 'pathfinder'),
  action('bringToFront', 'Bring to front', 'reorder'),
];

function App() {
  return (
    <ActionsProvider>
      <RegisterActions actions={ACTIONS} />
      <div data-testid="strip">
        <CommandBar />
        <StripDock />
      </div>
      <div data-testid="sidebar">
        <RightSidebar />
      </div>
      <ContextMenuHost />
    </ActionsProvider>
  );
}

const strip = () => within(screen.getByTestId('strip'));
const sidebar = () => within(screen.getByTestId('sidebar'));
const click = (el: Element) => act(() => { fireEvent.click(el); });

beforeEach(() => {
  drawPrefs().reset();
  // The code-drawn panels read a document this test has none of.
  drawPrefs().set('ui.surfaces', {
    properties: { hidden: true }, colors: { hidden: true }, layers: { hidden: true }, history: { hidden: true },
  });
});
afterEach(cleanup);

describe('surface assets', () => {
  it('draw as labeled toolbars in the strip by default', () => {
    renderWithIcons(<App />);
    for (const name of ['Arrange', 'Pathfinder', 'Path']) expect(strip().getByRole('toolbar', { name })).toBeDefined();
    expect(within(strip().getByRole('toolbar', { name: 'Path' })).getByRole('button', { name: 'Join' })).toBeDefined();
    expect(sidebar().queryByText('Path')).toBeNull();
  });

  it('open what does not fit on the line from a menu, so a long toolbar cannot widen the page', () => {
    // A proxy: jsdom has no layout, so this checks the mode the bar runs in, not the page's width.
    renderWithIcons(<App />);
    for (const name of ['Arrange', 'Pathfinder', 'Path']) {
      expect(strip().getByRole('toolbar', { name })).toHaveAttribute('data-overflow', 'menu');
    }
  });

  it('move from the strip to the sidebar, to a menu button, and back to the strip', () => {
    renderWithIcons(<App />);
    act(() => { fireEvent.contextMenu(strip().getByRole('toolbar', { name: 'Path' })); });
    expect(screen.queryByRole('menuitem', { name: 'Show as toolbar' })).toBeNull();
    click(screen.getByRole('menuitem', { name: 'Show as panel' }));

    expect(strip().queryByRole('toolbar', { name: 'Path' })).toBeNull();
    expect(sidebar().getByRole('button', { name: 'Path', expanded: true })).toBeDefined();
    expect(sidebar().getByRole('button', { name: 'Join' })).toBeDefined();

    click(sidebar().getByRole('button', { name: /Show Path as/ }));
    click(screen.getByRole('menuitem', { name: 'Show as menu' }));

    expect(sidebar().queryByRole('button', { name: 'Join' })).toBeNull();
    const trigger = strip().getByRole('button', { name: 'Path' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    click(trigger);
    expect(screen.getByRole('menuitem', { name: 'Join' })).toBeDefined();
    expect(screen.getByRole('menuitem', { name: 'Average' })).toBeDefined();
    click(screen.getByRole('menuitem', { name: 'Show as toolbar' }));

    expect(strip().getByRole('toolbar', { name: 'Path' })).toBeDefined();
    expect(drawPrefs().get('ui.surfaces').path).toEqual({ surface: 'bar', hidden: false });
  });

  it('hand focus to the surface they move to when switched from where focus was', () => {
    renderWithIcons(<App />);
    const join = within(strip().getByRole('toolbar', { name: 'Path' })).getByRole('button', { name: 'Join' });
    act(() => join.focus());
    act(() => { fireEvent.contextMenu(join); });
    click(screen.getByRole('menuitem', { name: 'Show as panel' }));
    expect(document.activeElement).toBe(sidebar().getByRole('button', { name: /Show Path as/ }));

    click(sidebar().getByRole('button', { name: /Show Path as/ }));
    click(screen.getByRole('menuitem', { name: 'Show as menu' }));
    expect(document.activeElement).toBe(strip().getByRole('button', { name: 'Path' }));

    click(strip().getByRole('button', { name: 'Path' }));
    click(screen.getByRole('menuitem', { name: 'Show as toolbar' }));
    expect(strip().getByRole('toolbar', { name: 'Path' })).toContainElement(document.activeElement as HTMLElement);
  });

  it('leave focus where it is when Preferences move a surface', () => {
    renderWithIcons(<><button type="button">Elsewhere</button><App /></>);
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    act(() => elsewhere.focus());
    act(() => {
      const all = drawPrefs().get('ui.surfaces');
      drawPrefs().set('ui.surfaces', { ...all, path: { ...all.path, surface: 'panel' } });
    });
    expect(document.activeElement).toBe(elsewhere);
  });

  const ORDER = { '': ['anchors', 'path', 'pathEffects'] };
  const setPath = (state: object) => act(() => {
    const all = drawPrefs().get('ui.surfaces');
    drawPrefs().set('ui.surfaces', { ...all, path: { ...all.path, ...state } });
  });
  const menuItems = () => {
    click(strip().getByRole('button', { name: 'Path' }));
    return screen.getAllByRole('menuitem').map((m) => m.textContent);
  };

  it('draw a menu in the stored order, ending with the switch', () => {
    setPath({ surface: 'menu', order: ORDER });
    renderWithIcons(<App />);
    const items = menuItems();
    expect(items.indexOf('Average')).toBeGreaterThan(-1);
    expect(items.indexOf('Average')).toBeLessThan(items.indexOf('Join'));
    expect(items.at(-1)).toMatch(/toolbar|panel/);
  });

  it('draw the stored order again once the asset is hidden and shown', () => {
    setPath({ surface: 'menu', order: ORDER });
    renderWithIcons(<App />);
    setPath({ hidden: true });
    expect(strip().queryByRole('button', { name: 'Path' })).toBeNull();
    setPath({ hidden: false });
    const items = menuItems();
    expect(items.indexOf('Average')).toBeLessThan(items.indexOf('Join'));
  });

  it('draw a panel in the stored order', () => {
    setPath({ surface: 'panel', order: ORDER });
    renderWithIcons(<App />);
    const names = sidebar().getAllByRole('button').map((b) => b.textContent);
    expect(names.indexOf('Average')).toBeGreaterThan(-1);
    expect(names.indexOf('Average')).toBeLessThan(names.indexOf('Join'));
  });

  it('offer a hide button on a panel only where the View menu can show it again', () => {
    drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), path: { surface: 'panel' }, undo: { surface: 'panel' } });
    renderWithIcons(<App />);
    expect(sidebar().getAllByRole('button', { name: 'Hide panel' })).toHaveLength(1);
  });
});

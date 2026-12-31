import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useSyncExternalStore, type ReactNode } from 'react';
import { ActionsProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { actionItems } from '@weasel-js/routing';
import { useActionStates } from '@weasel-js/ui/components/ActionBar';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import type { LoupeEvents, LoupeSettings } from '@weasel-js/hud/react';
import { CommandBar } from '../CommandBar';
import { LoupeProvider, useLoupeBinding } from '../LoupeProvider';
import { LOUPE_COPY_ID, LOUPE_TOGGLE_ID } from '@weasel-js/loupe';
import { drawPrefs } from '../prefs';
import { RightSidebar } from '../RightSidebar';
import { StripDock } from './StripSurfaces';
import { renderWithIcons } from '../testIcons';

// The lens itself needs a live canvas; what is under test is the state the asset drives into it.
const lens = vi.hoisted(() => ({ settings: null as LoupeSettings | null, events: null as LoupeEvents | null }));
vi.mock('@weasel-js/hud/react', async (importOriginal) => ({
  ...await importOriginal<typeof import('@weasel-js/hud/react')>(),
  useHud: () => ({}),
  useLoupe: (_ref: unknown, _hud: unknown, _source: unknown, settings: LoupeSettings, events: LoupeEvents) => {
    lens.settings = settings;
    lens.events = events;
  },
}));
vi.mock('@weasel-js/editing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/editing')>()),
  useActivePaints: () => ({ focused: 'fill', setFocusedColor: () => {} }),
}));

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

function App({ ready = true, children }: { ready?: boolean; children?: ReactNode }) {
  return (
    <ActionsProvider>
      <LoupeProvider canvasRef={{ current: null }} ready={ready} source={[]}>
        {children}
        <div data-testid="strip">
          <CommandBar />
          <StripDock />
        </div>
        <div data-testid="sidebar">
          <RightSidebar />
        </div>
        <ContextMenuHost />
      </LoupeProvider>
    </ActionsProvider>
  );
}

/** The toggle's and Copy's states as registry-drawn chrome reads them, written where the test can see them. */
function ActionStates() {
  const registry = useActionsRegistry()!;
  const all = useSyncExternalStore(registry.subscribe, registry.list, registry.list);
  const items = all.filter((a) => a.id === LOUPE_TOGGLE_ID || a.id === LOUPE_COPY_ID).flatMap(actionItems);
  const states = useActionStates(items);
  return <output data-testid="states">{items.map((item, i) => `${item.action.id}:${states[i]!.active}/${states[i]!.disabled}`).join(' ')}</output>;
}

/** Hands the test the binding the loupe asset's controls write through. */
function Binding({ into }: { into: { onChange?: (path: string, value: unknown) => void } }) {
  into.onChange = useLoupeBinding().onChange;
  return null;
}

const strip = () => within(screen.getByTestId('strip'));
const sidebar = () => within(screen.getByTestId('sidebar'));
const loupeBar = () => within(strip().getByRole('toolbar', { name: 'Loupe' }));
const click = (el: Element) => act(() => { fireEvent.click(el); });

beforeEach(() => {
  drawPrefs().reset();
  lens.settings = null;
  lens.events = null;
  // The code-drawn panels read a document this test has none of.
  drawPrefs().set('ui.surfaces', {
    properties: { hidden: true }, colors: { hidden: true }, layers: { hidden: true }, history: { hidden: true },
  });
});
afterEach(cleanup);

describe('the loupe asset', () => {
  it('draws as a toolbar holding only its switch while the loupe is off', () => {
    renderWithIcons(<App />);
    expect(loupeBar().getByRole('switch', { name: 'Loupe' })).not.toBeChecked();
    expect(loupeBar().queryByRole('spinbutton', { name: 'Magnification' })).toBeNull();
    expect(lens.settings).toMatchObject({ visible: false, mode: 'vector', factor: 8 });
  });

  it('drives the lens from its switch, mode, and magnification', () => {
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    expect(lens.settings?.visible).toBe(true);

    click(loupeBar().getByRole('radio', { name: 'Pixel' }));
    expect(lens.settings?.mode).toBe('pixel');

    const factor = loupeBar().getByRole('spinbutton', { name: 'Magnification' });
    act(() => {
      fireEvent.change(factor, { target: { value: '12' } });
      fireEvent.blur(factor);
    });
    expect(lens.settings?.factor).toBe(12);
  });

  it('keeps the mode and magnification as prefs, and the switch for the session', () => {
    drawPrefs().set('loupe.mode', 'pixel');
    drawPrefs().set('loupe.factor', 4);
    renderWithIcons(<App />);
    expect(lens.settings).toMatchObject({ visible: false, mode: 'pixel', factor: 4 });
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    click(loupeBar().getByRole('radio', { name: 'Vector' }));
    expect(drawPrefs().get('loupe.mode')).toBe('vector');
    expect(drawPrefs().stored()).not.toHaveProperty('loupe.on');
  });

  it('shows the color under the lens and copies it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    expect(loupeBar().getByRole('button', { name: 'Copy' })).toHaveAttribute('aria-disabled', 'true');

    act(() => { lens.events!.onColorChange('#336699'); });
    expect(loupeBar().getByRole('status', { name: 'Color' }).textContent).toBe('#336699');
    click(loupeBar().getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('#336699');
  });

  it('forgets the color once the loupe hides, so Copy has nothing stale to copy', () => {
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { lens.events!.onColorChange('#336699'); });
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    expect(loupeBar().getByRole('button', { name: 'Copy' })).toHaveAttribute('aria-disabled', 'true');
    expect(loupeBar().queryByText('#336699')).toBeNull();
  });

  it('forgets the color when the lens unmounts', () => {
    const { rerender } = renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { lens.events!.onColorChange('#336699'); });
    rerender(<App ready={false} />);
    expect(loupeBar().getByRole('button', { name: 'Copy' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('tells registry-drawn chrome when the loupe shows and when it has a color to copy', () => {
    renderWithIcons(<App><ActionStates /></App>);
    const states = () => screen.getByTestId('states').textContent;
    expect(states()).toBe(`${LOUPE_COPY_ID}:undefined/true ${LOUPE_TOGGLE_ID}:false/false`);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { lens.events!.onColorChange('#336699'); });
    expect(states()).toBe(`${LOUPE_COPY_ID}:undefined/false ${LOUPE_TOGGLE_ID}:true/false`);
  });

  it('stores only a mode the loupe has', () => {
    const binding: { onChange?: (path: string, value: unknown) => void } = {};
    renderWithIcons(<App><Binding into={binding} /></App>);
    for (const bad of [undefined, '', 'raster']) act(() => { binding.onChange!('mode', bad); });
    expect(drawPrefs().isSet('loupe.mode')).toBe(false);
    act(() => { binding.onChange!('mode', 'pixel'); });
    expect(drawPrefs().get('loupe.mode')).toBe('pixel');
  });

  it('turns its switch off when the lens is closed from its own chrome', () => {
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { lens.events!.onClose(); });
    expect(loupeBar().getByRole('switch', { name: 'Loupe' })).not.toBeChecked();
    expect(lens.settings?.visible).toBe(false);
  });

  it('stays bound as a panel and as a menu', () => {
    renderWithIcons(<App />);
    act(() => { drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), loupe: { surface: 'panel' } }); });
    expect(strip().queryByRole('toolbar', { name: 'Loupe' })).toBeNull();
    click(sidebar().getByRole('switch', { name: 'Loupe' }));
    expect(lens.settings?.visible).toBe(true);
    click(sidebar().getByRole('radio', { name: 'Pixel' }));
    expect(lens.settings?.mode).toBe('pixel');

    act(() => { drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), loupe: { surface: 'menu' } }); });
    click(strip().getByRole('button', { name: 'Loupe' }));
    expect(screen.getByRole('menuitemcheckbox', { name: 'Loupe' })).toHaveAttribute('aria-checked', 'true');
    click(screen.getByRole('menuitemradio', { name: 'Vector' }));
    expect(lens.settings?.mode).toBe('vector');
  });

  it('keeps its magnification and color as a menu, the magnification edited without closing it', () => {
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { lens.events!.onColorChange('#336699'); });
    act(() => { drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), loupe: { surface: 'menu' } }); });
    click(strip().getByRole('button', { name: 'Loupe' }));

    const factor = screen.getByRole('spinbutton', { name: 'Magnification' });
    expect(screen.getByRole('menuitem', { name: /Magnification/ })).toContainElement(factor);
    expect(factor).toHaveValue('8');
    act(() => {
      fireEvent.change(factor, { target: { value: '12' } });
      fireEvent.blur(factor);
    });
    expect(lens.settings?.factor).toBe(12);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(factor).toHaveValue('12');

    expect(screen.getByRole('menuitem', { name: /^Color\s*#336699$/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows the first sample, and enables Copy, in a menu opened before it arrived', () => {
    renderWithIcons(<App />);
    click(loupeBar().getByRole('switch', { name: 'Loupe' }));
    act(() => { drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), loupe: { surface: 'menu' } }); });
    click(strip().getByRole('button', { name: 'Loupe' }));
    expect(screen.getByRole('menuitem', { name: 'Copy' })).toHaveAttribute('aria-disabled', 'true');

    act(() => { lens.events!.onColorChange('#336699'); });
    expect(screen.getByRole('menuitem', { name: /^Color\s*#336699$/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Copy' })).not.toHaveAttribute('aria-disabled', 'true');
  });
});

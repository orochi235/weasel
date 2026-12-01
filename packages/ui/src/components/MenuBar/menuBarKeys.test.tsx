import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  useActionsRegistry,
  useGestureDispatcher,
  type UseGestureDispatcherOptions,
} from '@weasel-js/routing/react';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { isApplePlatform } from '@weasel-js/gestures';
import { pref, type PrefGroup } from '@weasel-js/prefs';
import { MenuBar, type MenuAccessChord } from './MenuBar';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';

/** Every dispatcher mounted, by its options: how the test reaches the registry the bar's own dispatcher reads. */
const mounted = vi.hoisted(() => [] as UseGestureDispatcherOptions[]);
vi.mock('@weasel-js/routing/react', async (importOriginal) => {
  const routing = await importOriginal<typeof import('@weasel-js/routing/react')>();
  return {
    ...routing,
    useGestureDispatcher: (opts: UseGestureDispatcherOptions) => {
      mounted.push(opts);
      routing.useGestureDispatcher(opts);
    },
  };
});

afterEach(cleanup);

const ran: string[] = [];
beforeEach(() => { ran.length = 0; mounted.length = 0; });

const INITIAL = [{ channel: '*', phase: 'initial' }] as const;
const act1 = (id: string, label: string, defaultBinding?: Action['defaultBinding']): Action => ({
  id, label, ...(defaultBinding ? { defaultBinding } : {}), invoker: { timing: 'immediate', run: () => { ran.push(id); } },
});
const ACTIONS = [
  act1('file.new', 'New'),
  act1('file.open', 'Open'),
  act1('edit.undo', 'Undo', [{ kind: 'key', key: 'z', mods: { mod: true }, phase: [...INITIAL] }]),
  act1('app.find', 'Find', [{ kind: 'key', key: 'f', code: 'KeyF', mods: { alt: true }, phase: [...INITIAL] }]),
];

const SCHEMA: PrefGroup = pref.group('', {
  file: { ...pref.group('File', { new: pref.action('file.new'), open: pref.action('file.open') }, { as: 'menu' }), access: 'f' },
  edit: pref.group('Edit', { undo: pref.action('edit.undo') }, { as: 'menu' }),
});

/** SCHEMA with File disabled until `on` is set. */
const FILE_GATED: PrefGroup = pref.group('', {
  on: pref.boolean('On', false),
  file: { ...SCHEMA.children.file!, enableIf: { path: 'on' } },
  edit: SCHEMA.children.edit!,
});

/** The app's own keys, on a dispatcher of its own as an app's canvas would run one. */
function AppKeys() {
  const registry = useActionsRegistry() as ActionsRegistry;
  useGestureDispatcher({
    canvasRef: { current: null }, actions: registry, entriesById: new Map(), channels: { contextMenu: false, ingest: false },
  });
  return null;
}

function setup({ accessChord, schema = SCHEMA }: { accessChord?: MenuAccessChord; schema?: PrefGroup } = {}) {
  render(
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <RegisterActions actions={ACTIONS} />
          <AppKeys />
          <input aria-label="Name" />
          <MenuBar schema={schema} values={{ on: false }} {...(accessChord ? { accessChord } : {})} />
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>,
  );
  return { file: screen.queryByRole('menuitem', { name: 'File' })! };
}

const rowNames = () => screen.getAllByRole('menuitem').filter((el) => el.closest('[role="menu"]')).map((el) => el.textContent);
/** Option+F as macOS reports it: the character it types, with the physical key in `code`. */
const altF = { key: 'ƒ', code: 'KeyF', altKey: true };
const altE = { key: '´', code: 'KeyE', altKey: true };

/** Two panes, each with its own bar and a field. */
function setupTwo() {
  render(
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <RegisterActions actions={ACTIONS} />
          <section aria-label="Left"><MenuBar schema={SCHEMA} label="Left bar" /><input aria-label="Left field" /></section>
          <section aria-label="Right"><MenuBar schema={SCHEMA} label="Right bar" /><input aria-label="Right field" /></section>
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>,
  );
  const fileIn = (bar: string) => within(screen.getByRole('menubar', { name: bar })).getByRole('menuitem', { name: 'File' });
  return { left: fileIn('Left bar'), right: fileIn('Right bar') };
}

describe('MenuBar keys', () => {
  it('focuses the first title on F10', () => {
    const { file } = setup();
    fireEvent.keyDown(window, { key: 'F10', code: 'F10' });
    expect(document.activeElement).toBe(file);
  });

  it('focuses the bar on F10 from a text field', () => {
    const { file } = setup();
    const input = screen.getByRole('textbox', { name: 'Name' });
    act(() => input.focus());
    fireEvent.keyDown(input, { key: 'F10', code: 'F10' });
    expect(document.activeElement).toBe(file);
  });

  it('focuses only the bar nearest focus on F10 when two are mounted', () => {
    const { left, right } = setupTwo();
    const rightField = screen.getByRole('textbox', { name: 'Right field' });
    act(() => rightField.focus());
    fireEvent.keyDown(rightField, { key: 'F10', code: 'F10' });
    expect(document.activeElement).toBe(right);
    fireEvent.keyDown(right, { key: 'F10', code: 'F10' });
    expect(document.activeElement).toBe(right);
    act(() => { (document.activeElement as HTMLElement).blur(); });
    fireEvent.keyDown(window, { key: 'F10', code: 'F10' });
    expect(document.activeElement).toBe(left);
  });

  it('leaves F10 to the app and the browser while the bar has no title', () => {
    setup({ schema: pref.group('', { on: pref.boolean('On', false) }) });
    const event = createEvent.keyDown(window, { key: 'F10', code: 'F10' });
    fireEvent(window, event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('opens a title’s menu on Alt and its access letter with focus in the bar, first row highlighted', () => {
    const { file } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, altF);
    const menu = screen.getByRole('menu');
    expect(rowNames()).toEqual(['New', 'Open']);
    expect(menu.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: 'New' }).id);
  });

  it('leaves Alt and an access letter to the app while focus is outside the bar', () => {
    setup();
    fireEvent.keyDown(document.body, altF);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(ran).toEqual(['app.find']);
  });

  it('leaves the chord to the browser while focus is outside the bar and the app binds nothing on it', () => {
    setup({ accessChord: { ctrl: true, alt: true } });
    const event = createEvent.keyDown(document.body, { ...altF, ctrlKey: true });
    fireEvent(document.body, event);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(event.defaultPrevented).toBe(false);
  });

  it('reads only the first character of a declared letter', () => {
    const { file } = setup({ schema: { ...SCHEMA, children: { ...SCHEMA.children, file: { ...SCHEMA.children.file!, access: 'fx' } } } as PrefGroup });
    act(() => file.focus());
    fireEvent.keyDown(file, altF);
    expect(rowNames()).toEqual(['New', 'Open']);
  });

  it('opens nothing on Alt and a letter no title declares', () => {
    const { file } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, altE);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens nothing on Ctrl+Alt and a letter under the default chord', () => {
    const { file } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, { ...altF, ctrlKey: true });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('takes the chord the host gives instead of Alt', () => {
    const { file } = setup({ accessChord: { ctrl: true, alt: true } });
    act(() => file.focus());
    fireEvent.keyDown(file, altF);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.keyDown(file, { ...altF, ctrlKey: true });
    expect(rowNames()).toEqual(['New', 'Open']);
  });

  it('routes its keys through a registry holding only its own two actions, none of the app’s', () => {
    setup();
    const own = mounted.find((o) => o.keyboard === 'first');
    expect(own?.actions.list().map((a) => a.id).sort()).toEqual(['menu.bar', 'menu.open']);
  });

  it('runs an app key binding once, through the app, with the bar mounted', () => {
    setup();
    const mac = isApplePlatform();
    fireEvent.keyDown(document.body, { key: 'z', code: 'KeyZ', metaKey: mac, ctrlKey: !mac });
    expect(ran).toEqual(['edit.undo']);
  });

  it('takes an access chord ahead of an app binding on the same keys while focus is in the bar', () => {
    const { file } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, altF);
    expect(screen.getByRole('menu')).toBeDefined();
    expect(ran).toEqual([]);
  });

  it('leaves a disabled title’s access chord to the app', () => {
    setup({ schema: FILE_GATED });
    const edit = screen.getByRole('menuitem', { name: 'Edit' });
    act(() => edit.focus());
    fireEvent.keyDown(edit, altF);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(ran).toEqual(['app.find']);
  });

  it('opens the title whose letter a press types, not the one under that physical key on QWERTY', () => {
    const schema = pref.group('', {
      a: { ...pref.group('Arrange', { new: pref.action('file.new') }, { as: 'menu' }), access: 'a' },
      q: { ...pref.group('Query', { open: pref.action('file.open') }, { as: 'menu' }), access: 'q' },
    });
    setup({ schema });
    const arrange = screen.getByRole('menuitem', { name: 'Arrange' });
    act(() => arrange.focus());
    // AZERTY: the key typing `q` sits where QWERTY has A.
    fireEvent.keyDown(arrange, { key: 'q', code: 'KeyA', altKey: true });
    expect(rowNames()).toEqual(['Open']);
  });

  it('opens nothing for a letter that a press’s physical key bears on QWERTY but that it does not type', () => {
    const { file } = setup();
    act(() => file.focus());
    // Dvorak: the QWERTY F key types `u`.
    fireEvent.keyDown(file, { key: 'u', code: 'KeyF', altKey: true });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('leaves the access chord to a focused text input', () => {
    setup();
    const input = screen.getByRole('textbox', { name: 'Name' });
    act(() => input.focus());
    fireEvent.keyDown(input, altF);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

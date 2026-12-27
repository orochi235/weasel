import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download can't be driven from a test: Save hands its file here.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
}));

type At = { x: number; y: number };
type Box = At & { width: number; height: number };

/** The preferences this step adds: where the toolbars sit and the open tab. */
const SHELL = ['shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** What `localStorage` holds for a leaf: the value the store wrote, stamped with its schema version. */
function storedAt(path: string): unknown {
  const raw = localStorage.getItem(`stoat.prefs.${path}`);
  return raw === null ? undefined : (JSON.parse(raw) as { value: unknown }).value;
}

/** Every test shares the page's `localStorage`, so the shell's records are removed around each one. */
function forgetShell() {
  for (const path of SHELL) localStorage.removeItem(`stoat.prefs.${path}`);
}

// A toolbar folds what does not fit into a menu, so the page is wide enough for every button to be on its bar.
beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(() => {
  forgetShell();
  // With view transitions on, a toast reaches the page only on the next rendered frame, which a loaded runner can
  // withhold past a query's timeout.
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    query.includes('prefers-reduced-motion') ? ({ ...real(query), matches: true } as MediaQueryList) : real(query),
  );
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  disk.file = null;
  // A store closing writes what it still holds, so its records are removed after it has.
  await pause(50);
  forgetShell();
});

/** Start's fill. */
const START = '#9ecae1';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** A point of the first page with nothing on it, between Start and the group. */
const EMPTY_AT: At = { x: 185, y: 140 };

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The middle of an element, in client coordinates. */
function middleOf(el: Element): At {
  const rect = el.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** A pointer event of the one mouse these tests hold a button of. */
const send = (target: EventTarget, type: string, at: At) => target.dispatchEvent(new PointerEvent(type, {
  bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true,
  button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at.x, clientY: at.y,
}));

/** Presses on `on` and moves to `to` with the button held. A drag follows the document's moves, not its element's. */
async function dragTo(on: Element, to: At, release = true) {
  const from = middleOf(on);
  await act(async () => {
    send(on, 'pointerdown', from);
    for (let i = 1; i <= 8; i++) {
      send(document, 'pointermove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
    }
    if (release) send(document, 'pointerup', to);
  });
}

/** The boxes with this label in the file Save last wrote. A box's label is its child that is one. */
async function savedBoxes(label: string) {
  type SavedNode = { id: string; parent?: string; data?: { role?: string; text?: string } };
  const file = JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } };
  const nodes = file.scene.nodes;
  const labelOf = (id: string) => nodes.find((n) => n.parent === id && n.data?.role === 'label')?.data?.text;
  return nodes.filter((n) => n.data?.role === 'box' && labelOf(n.id) === label);
}

/** Ways to read and drive one rendering of Stoat. Menus, dialogs, and toasts are drawn outside the app's own
 *  element, so they are found through `view`, whose queries search the whole page. */
function controls(view: ReturnType<typeof render>) {
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  /** Why a button is held, or `null` for one that is not. The kit leaves a button that has a reason focusable,
   *  marked `aria-disabled` and described by the reason. */
  const reason = (name: string) => {
    const b = button(name);
    if (b.disabled) return '';
    return b.getAttribute('aria-disabled') === 'true' ? b.getAttribute('aria-description') : null;
  };
  /** A key pressed and let go: a tap. The main canvas claims the keys on mount. */
  const tap = (key: string) => {
    const code = `Key${key.toUpperCase()}`;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
    }
  };
  /** Runs Save from the File menu, and answers the text of the file it wrote. */
  const save = async () => {
    disk.file = null;
    const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'File' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: /^Save/ }));
    await expect.poll(() => disk.file).not.toBeNull();
    await expect.poll(() => view.queryByRole('menu')).toBeNull();
    return disk.file!.text();
  };
  // The history is the sidebar's last panel, under the tabs.
  const history = () => within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history().queryAllByRole('option').map((option) => option.textContent);
  const tab = (name: string) => view.getByRole('tab', { name });
  /** The dock a toolbar sits in, by the marks the kit's dock puts on its own elements. */
  const dockOf = (bar: string) => view.container.querySelector(`[data-dock] [data-dock-bar="${bar}"]`)
    ?.closest('[data-dock]')?.getAttribute('data-dock');
  return { view, canvas, button, reason, tap, save, entries, tab, dockOf };
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page. */
async function atHome() {
  const at = controls(render(<Stoat />));
  at.canvas.scrollIntoView({ block: 'center' });
  fireEvent.click(at.button('100%'));
  await expect.poll(() => colorAt(at.canvas, inside(START_POSE))).toBe(START);
  return at;
}

it('keeps its toolbars in a dock, where one moves by its handle and is where it was left after a reload', async () => {
  const { view, button, dockOf } = await atHome();
  // The toolbars open on one row along the top, and the dock at the foot is empty.
  expect(['view', 'edit', 'history', 'file'].map(dockOf)).toEqual(['top', 'top', 'top', 'top']);
  expect(view.container.querySelectorAll('[data-dock="top"] [data-dock-row]')).toHaveLength(1);

  // In a movable dock a bar's name is its handle: a button, which Alt and an arrow key move by a row. Past the top
  // dock's last row, the next place down is the dock at the foot.
  const handle = button('Move File toolbar');
  expect(handle.textContent).toBe('File');
  fireEvent.keyDown(handle, { key: 'ArrowDown', altKey: true });
  await expect.poll(() => dockOf('file')).toBe('bottom');
  expect(view.container.querySelector('[data-dock-announce]')?.textContent)
    .toBe('File toolbar, bottom dock, row 1, position 1 of 1');
  // The bar was moved, not drawn again: it is the same toolbar, with its controls.
  expect(within(view.getByRole('toolbar', { name: 'File' })).getByRole('button', { name: 'Save' })).toBeTruthy();

  // The dock keeps nothing. It reported the move, and Stoat wrote the layout to its preferences.
  const stored = () => (storedAt('shell.toolbars') as { docks: Record<string, string[][]> } | undefined)?.docks;
  await expect.poll(() => stored()?.bottom?.flat()).toEqual(['file']);
  expect(stored()?.top?.flat()).toEqual(['view', 'edit', 'history']);
  view.unmount();
  await pause(50);
  const again = controls(render(<Stoat />));
  await expect.poll(() => again.dockOf('file')).toBe('bottom');
  expect(['view', 'edit', 'history'].map(again.dockOf)).toEqual(['top', 'top', 'top']);
});

it('draws one panel at a time under the tabs, and opens on the tab last chosen', async () => {
  const { view, tab } = await atHome();
  const panel = () => within(view.getByRole('tabpanel'));
  // The inspector is the open tab. The other panels are not hidden: they are not mounted.
  expect(tab('Inspector').getAttribute('aria-selected')).toBe('true');
  expect(panel().getByText('Nothing selected')).toBeTruthy();
  expect(view.queryByRole('listbox', { name: 'Boxes' })).toBeNull();

  fireEvent.click(tab('Boxes'));
  const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
  expect(tab('Boxes').getAttribute('aria-selected')).toBe('true');
  expect(view.queryByText('Nothing selected')).toBeNull();
  // The selection is the scene's, so a row chosen here is what the inspector shows when its tab comes back.
  fireEvent.click(list.getAllByRole('option').find((row) => row.textContent?.startsWith('Start'))!);
  fireEvent.click(tab('Inspector'));
  await expect.poll(() => view.queryByRole('listbox', { name: 'Boxes' })).toBeNull();
  expect(view.getAllByRole('tabpanel')).toHaveLength(1);
  expect(view.queryByText('Nothing selected')).toBeNull();

  // Which tab is open is a preference, so a second Stoat opens on it.
  fireEvent.click(tab('Paint order'));
  await expect.poll(() => storedAt('shell.tab')).toBe('order');
  view.unmount();
  await pause(50);
  const again = controls(render(<Stoat />));
  expect(again.tab('Paint order').getAttribute('aria-selected')).toBe('true');
});

it('walks the stencils by the arrow keys and typed letters, and lands the one that is pressed', async () => {
  const { view, canvas, entries, save } = await atHome();
  const palette = within(view.getByRole('grid', { name: 'Stencils' }));
  const [note, step, risk] = ['Note', 'Step', 'Risk'].map((name) => palette.getByRole('gridcell', { name }));
  const stops = () => [note, step, risk].map((cell) => cell.tabIndex);
  // One row is in the tab order: the palette is one stop, and the keys move within it.
  expect(stops()).toEqual([0, -1, -1]);
  act(() => note.focus());
  fireEvent.keyDown(note, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(step);
  await expect.poll(stops).toEqual([-1, 0, -1]);
  // The strip runs across, so Down moves nothing, but a grid's plain arrows are its own and the canvas hears none.
  fireEvent.keyDown(step, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(step);
  await pause(100);
  expect(view.queryByRole('alertdialog')).toBeNull();
  // With Shift the arrow is the page's: the canvas has nothing selected to nudge and says so in a toast, which is
  // dismissed before the next test.
  fireEvent.keyDown(step, { key: 'ArrowDown', shiftKey: true });
  expect(document.activeElement).toBe(step);
  fireEvent.click(await view.findByRole('button', { name: 'Dismiss notification' }));
  await expect.poll(() => view.queryByRole('alertdialog')).toBeNull();
  fireEvent.keyDown(step, { key: 'Home' });
  expect(document.activeElement).toBe(note);
  // A typed letter finds the next row whose name starts with it.
  fireEvent.keyDown(note, { key: 'r' });
  expect(document.activeElement).toBe(risk);
  await expect.poll(stops).toEqual([-1, -1, 0]);

  // Enter on a row hands the canvas its stencil, as a click on the row does: one entry of the history each.
  const before = entries();
  fireEvent.keyDown(risk, { key: 'Enter' });
  await expect.poll(entries).toEqual([...before, 'Draw box']);
  fireEvent.click(note);
  await expect.poll(entries).toEqual([...before, 'Draw box', 'Draw box']);

  // A press that moves is a carry, with the kit's ghost at the pointer, and it lands where it is let go.
  const rect = canvas.getBoundingClientRect();
  const drop = { x: rect.left + EMPTY_AT.x, y: rect.top + EMPTY_AT.y };
  await dragTo(step, drop, false);
  expect(document.querySelector('.stoat-stencil-ghost')).not.toBeNull();
  await act(async () => {
    send(document, 'pointerup', drop);
    // A browser follows the release of a captured press with a click on the cell that held it, counting the press,
    // which the palette has to leave alone.
    fireEvent.click(step, { detail: 1 });
  });
  await expect.poll(entries).toEqual([...before, 'Draw box', 'Draw box', 'Draw box']);
  expect(document.querySelector('.stoat-stencil-ghost')).toBeNull();
  // Each stencil arrived once, as a box with its stencil's name.
  await save();
  for (const name of ['Risk', 'Note', 'Step']) expect(await savedBoxes(name)).toHaveLength(1);
});

it('says in a toast why a key did nothing, in the words its button gives', async () => {
  const { view, tap, reason, entries, tab } = await atHome();
  // Each button asks its action whether it would run, and asks again when a canvas says something changed.
  await expect.poll(() => reason('Delete')).toBe('Selection required');
  expect(reason('Add box')).toBeNull();
  fireEvent.click(tab('Boxes'));
  const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
  fireEvent.click(list.getAllByRole('option').find((row) => row.textContent?.startsWith('Start'))!);
  await expect.poll(() => reason('Delete')).toBeNull();

  // The lane holds four boxes. B adds one each time it is tapped, and the button hears the fourth fill the lane.
  const before = entries();
  for (let i = 0; i < 4; i++) tap('b');
  await expect.poll(entries).toEqual([...before, 'Add box', 'Add box', 'Add box', 'Add box']);
  await expect.poll(() => reason('Add box')).toBe('The lane is full');
  expect(view.queryByRole('alertdialog')).toBeNull();

  // A fifth tap reaches only an action that refuses. The kit's toast region hears that, and says why.
  tap('b');
  const toast = await view.findByRole('alertdialog');
  expect(toast.textContent).toContain('Add box');
  expect(toast.textContent).toContain('The lane is full');
  expect(entries()).toHaveLength(before.length + 4);
  // The queue outlives the app that mounted its region, so the toast is dismissed before the next test.
  fireEvent.click(within(toast).getByRole('button', { name: 'Dismiss notification' }));
  await expect.poll(() => view.queryByRole('alertdialog')).toBeNull();
});

it('saves the same file however the shell is arranged', async () => {
  const { button, save, tab, dockOf } = await atHome();
  const before = await save();
  // A toolbar moved and another tab opened: each is written to the preferences.
  fireEvent.keyDown(button('Move File toolbar'), { key: 'ArrowDown', altKey: true });
  await expect.poll(() => dockOf('file')).toBe('bottom');
  fireEvent.click(tab('Boxes'));
  await expect.poll(() => SHELL.map(storedAt).filter((value) => value !== undefined)).toHaveLength(2);
  // None of it is the document's: the file is the same to the byte, and names nothing of the shell.
  const after = await save();
  expect(after).toBe(before);
  expect(after).not.toMatch(/toolbars|"docks"|"shell"/);
});

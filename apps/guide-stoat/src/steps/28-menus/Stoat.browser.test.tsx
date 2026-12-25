import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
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

/** What each copy would have put on the system clipboard, which every test on the machine shares: kept here. */
const copies: ClipboardItem[][] = [];

// A menu is placed against the viewport, and a right-click needs its canvas inside it. The window hears of its new
// size a frame or more after the call, and an open menu closes on a resize, so the first test waits for it.
beforeAll(async () => {
  const resized = window.innerWidth === 1200 && window.innerHeight === 900
    ? null
    : new Promise((resolve) => { window.addEventListener('resize', resolve, { once: true }); });
  await page.viewport(1200, 900);
  await resized;
});
beforeEach(() => {
  vi.spyOn(navigator.clipboard, 'write').mockImplementation(async (items) => { copies.push(items); });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  copies.length = 0;
  disk.file = null;
});

type At = { x: number; y: number };
type Box = At & { width: number; height: number };

/** Start's fill. */
const START = '#9ecae1';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** The canvas's size, and so the middle of its view at 100%. */
const VIEW_CENTER: At = { x: 560 / 2, y: 320 / 2 };
/** A point of the first page with nothing on it, between Start and the group. */
const EMPTY_AT: At = { x: 185, y: 140 };

/** Checks a pose to within a unit: a mouse event reports whole client pixels, and the canvas's corner is not on one. */
function expectPose(pose: Box | undefined, want: Box) {
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(pose![key] - want[key])).toBeLessThan(1);
}

/** A node in a saved file, as far as these tests read one. */
interface SavedNode {
  id: string;
  parent?: string;
  pose: Box;
  data?: { role?: string; text?: string };
}

/** The boxes with this label in the file Save last wrote. A box's label is its child that is one. */
async function savedBoxes(label: string) {
  const file = JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } };
  const nodes = file.scene.nodes;
  const labelOf = (id: string) => nodes.find((n) => n.parent === id && n.data?.role === 'label')?.data?.text;
  return nodes.filter((n) => n.data?.role === 'box' && labelOf(n.id) === label);
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page, and ways to right-click on the canvas, open a
 *  menu from the menu bar, and read the history and the list of boxes. Menus and dialogs are drawn outside the app's
 *  own element, so they are found through `view`, whose queries search the whole page. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  canvas.scrollIntoView({ block: 'center' });
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  /** Whether a button's action refuses. The kit leaves a button that has a reason focusable and marks it
   *  `aria-disabled`, so its tooltip can say why; one with no reason is natively disabled. */
  const refused = (name: string) => button(name).disabled || button(name).getAttribute('aria-disabled') === 'true';
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, inside(START_POSE))).toBe(START);
  /** A canvas point in client coordinates. */
  const client = (at: At): At => {
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + at.x, y: rect.top + at.y };
  };
  /** A right-click, as the browser reports one: a `contextmenu` event at the pointer. */
  const rightClick = (at: At) => {
    const { x, y } = client(at);
    canvas.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y,
    }));
  };
  /** Keys go to the canvas last pressed. A middle press, let go where it went down, starts no gesture. */
  const takeKeys = () => {
    const { x, y } = client(VIEW_CENTER);
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
        button: 1, buttons: type === 'pointerup' ? 0 : 4, clientX: x, clientY: y,
      }));
    }
  };
  /** The one menu open, once it is drawn. */
  const openMenu = async () => within(await view.findByRole('menu'));
  const noMenu = () => expect.poll(() => view.queryByRole('menu')).toBeNull();
  // A title of the bar is a `menuitem` too, so titles are looked for in the bar and rows in the menu.
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  /** Presses a title of the menu bar, and answers the menu it opens. */
  const pull = (title: string) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    return openMenu();
  };
  // An open dialog hides the rest of the page from role queries, so the lists are read hidden or not.
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.queryAllByRole('option', { hidden: true }).map((option) => option.textContent);
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  /** The rows of the "Boxes" list with this name. A row's label is its node's name, which for a box is its label's
   *  text, then its page's. */
  const rows = (name: string) => list.queryAllByRole('option', { hidden: true })
    .filter((option) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent === name);
  const selected = (name: string) => rows(name).map((row) => row.getAttribute('aria-selected') === 'true');
  return { view, button, refused, rightClick, takeKeys, openMenu, noMenu, pull, entries, rows, selected };
}

it('opens the menu for a box on a right-click, whose rows run actions and show which would refuse', async () => {
  const { rightClick, openMenu, noMenu, entries, selected } = await atHome();
  const before = entries();
  rightClick(inside(START_POSE));
  const menu = await openMenu();
  // The right-click selected Start first, as a press would, so every row acts on it.
  await expect.poll(() => selected('Start')).toEqual([true]);

  // The menu declared for a box: Paint is Stoat's own action, and Arrange is the menu bar's menu, as a submenu.
  const paint = menu.getByRole('menuitem', { name: /^Paint/ });
  expect(paint.getAttribute('aria-disabled')).toBeNull();
  expect(menu.getByRole('menuitem', { name: /^Arrange/ }).getAttribute('aria-haspopup')).toBe('menu');
  // Nothing has been copied, so the kit's paste action refuses, and its row is drawn disabled.
  expect(menu.getByRole('menuitem', { name: /^Paste/ }).getAttribute('aria-disabled')).toBe('true');

  // Choosing a row closes the menu and runs the action it names: one entry.
  fireEvent.click(paint);
  await expect.poll(entries).toEqual([...before, 'Paint']);
  await noMenu();
});

it('pastes from the menu of the empty page at the point the menu was opened at', async () => {
  const { button, refused, rightClick, openMenu, noMenu, pull, entries, rows } = await atHome();
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => refused('Copy')).toBe(false);
  fireEvent.click(button('Copy'));
  await expect.poll(() => refused('Paste')).toBe(false);

  const before = entries();
  rightClick(EMPTY_AT);
  const menu = await openMenu();
  // Nothing is under the pointer, so this is the menu declared for the empty page: it has no Paint row.
  expect(menu.queryByRole('menuitem', { name: /^Paint/ })).toBeNull();
  const paste = menu.getByRole('menuitem', { name: /^Paste/ });
  expect(paste.getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(paste);
  await expect.poll(entries).toEqual([...before, 'Paste']);
  await noMenu();

  // The row passed the action the world point its menu opened at, and the copy's corner is there. Save runs
  // here from the File menu; a menu adds nothing to the file it writes.
  fireEvent.click((await pull('File')).getByRole('menuitem', { name: /^Save/ }));
  await expect.poll(() => disk.file).not.toBeNull();
  const copy = (await savedBoxes('Start')).find((box) => box.id !== 'start');
  expect(copy?.parent).toBe('page-1');
  expectPose(copy?.pose, { ...START_POSE, ...EMPTY_AT });
});

it('opens the menu for the selection on Shift+F10, with its first row highlighted', async () => {
  const { view, takeKeys, openMenu, noMenu, rows, selected } = await atHome();
  fireEvent.click(rows('Start')[0]);
  await expect.poll(() => selected('Start')).toEqual([true]);
  takeKeys();
  window.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'F10', code: 'F10', shiftKey: true, bubbles: true, cancelable: true,
  }));
  // The same menu a right-click on Start opens, picked from the selection. Opened by a key, it starts on a row.
  const first = (await openMenu()).getAllByRole('menuitem')[0];
  expect(first.textContent).toMatch(/^Paint/);
  const menu = view.getByRole('menu');
  await expect.poll(() => menu.getAttribute('aria-activedescendant')).toBe(first.id);
  fireEvent.keyDown(menu, { key: 'Escape' });
  await noMenu();
});

it('runs an action from the menu bar, whose row shows the key the action is bound to', async () => {
  const { pull, noMenu, entries } = await atHome();
  const before = entries();
  const menu = await pull('Edit');
  // The row holds no key of its own: it shows the one `stoat.addBox` binds.
  const addBox = menu.getByRole('menuitem', { name: /^Add box/ });
  expect(addBox.textContent).toMatch(/^Add box\s*B$/);
  fireEvent.click(addBox);
  await expect.poll(entries).toEqual([...before, 'Add box']);
  await noMenu();
});

it("edits a preference from the View menu, through the preferences' store", async () => {
  const { view, pull, noMenu } = await atHome();
  const stage = view.container.querySelector('.stoat-stage')!;
  /** Whether the rulers are on the canvas, which follows the `rulers.visible` preference. */
  const ruled = () => stage.querySelector('[data-unit]') !== null;
  const row = async () => (await pull('View')).getByRole('menuitemcheckbox', { name: /^Show rulers/ });
  // Every test shares the page's `localStorage`, so this one reads where the preference starts and puts it back.
  const was = ruled();
  const before = await row();
  expect(before.getAttribute('aria-checked')).toBe(String(was));
  fireEvent.click(before);
  await expect.poll(ruled).toBe(!was);
  await noMenu();

  // The menu is resolved again as it opens, so the row reads the value the store holds now.
  const after = await row();
  expect(after.getAttribute('aria-checked')).toBe(String(!was));
  fireEvent.click(after);
  await expect.poll(ruled).toBe(was);
  await noMenu();
});

it('finds an action in the command palette by typed text, and runs it', async () => {
  const { view, pull, entries } = await atHome();
  const before = entries();
  // The palette is opened by an action too, so a row of the Help menu can name it.
  fireEvent.click((await pull('Help')).getByRole('menuitem', { name: /^Commands/ }));
  const palette = within(await view.findByRole('dialog', { name: 'Commands' }));
  const search = palette.getByRole('combobox', { name: 'Search actions' });
  fireEvent.change(search, { target: { value: 'add box' } });
  // The one entry the text leaves is highlighted, and Enter runs it.
  const found = palette.getAllByRole('option');
  expect(found.map((option) => option.textContent)).toEqual([expect.stringMatching(/^Add box/)]);
  expect(found[0].getAttribute('aria-selected')).toBe('true');
  fireEvent.keyDown(search, { key: 'Enter' });
  await expect.poll(entries).toEqual([...before, 'Add box']);
  await expect.poll(() => view.queryByRole('dialog')).toBeNull();
});

it('lists the keys of the tools and the actions in the shortcut sheet', async () => {
  const { view, pull } = await atHome();
  fireEvent.click((await pull('Help')).getByRole('menuitem', { name: /^Keyboard shortcuts/ }));
  const sheet = within(await view.findByRole('dialog', { name: 'Keyboard shortcuts' }));
  const shortcuts = within(sheet.getByRole('region', { name: 'Shortcuts' }));
  // Read from the bindings in force: the box tool's key from the tools, and `stoat.addBox`'s from the registry.
  const lines = () => shortcuts.getAllByRole('listitem').map((line) => line.textContent);
  await expect.poll(lines).toContainEqual(expect.stringMatching(/^Box\s*R$/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Add box\s*B$/));
  fireEvent.click(sheet.getByRole('button', { name: 'Close dialog' }));
  await expect.poll(() => view.queryByRole('dialog')).toBeNull();
});

it.each<[string, string | RegExp, string[]]>([
  ['the page', 'Show page-2 (page)', ['Page 1']],
  ['the page run', /^Show .* \(page run\)$/, []],
])("drops a page's caption with %s hidden, and undo brings it back", async (_name, row, left) => {
  const { view, button } = await atHome();
  const captions = () => [...view.container.querySelectorAll('.stoat-page-caption')].map((el) => el.textContent);
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  fireEvent.click(view.getByRole('checkbox', { name: row }));
  await expect.poll(captions).toEqual(left);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
});

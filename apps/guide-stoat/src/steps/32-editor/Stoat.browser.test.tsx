import { CANVAS } from '../03-view/page';
import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { isApplePlatform } from '@weasel-js/gestures';
import { Stoat } from './Stoat';
import { encodeSceneDocument } from '@weasel-js/core';
import { ID, PAGE_SIZE, SESSION, createFirstScene } from './document';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

type At = { x: number; y: number };
type Box = At & { width: number; height: number };
type Chord = { shiftKey?: boolean; altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };

/** What `mod` is on the machine running the test: Command on an Apple platform, Ctrl elsewhere. */
const MOD: Chord = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
/** A click that adds to the selection, on either platform. */
const EXTEND: Chord = { metaKey: true, ctrlKey: true };
/** The preferences a test here may write: the theme's two, and the shell's, which a mounted Stoat writes. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** The frame saves 300 ms after the last change, so a poll on what it stored is given longer than the default: a
 *  loaded CI runner has taken over 4 s. */
const SOON = { timeout: 15_000 };

/** Every test shares the page's `localStorage`, so the records Stoat writes are removed around each one: its
 *  preferences, and the session, which is the scene, its undo stack, and any entry set aside as unreadable. */
function forgetRecords() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.session.')) localStorage.removeItem(key);
}

type StoredScene = { nodes: unknown[]; savedAt?: number } & Record<string, unknown>;

/** The session's scene as `localStorage` holds it: the snapshot, stamped with when it was stored. */
function storedScene(): StoredScene | null {
  const raw = localStorage.getItem(SESSION.sceneKey);
  return raw === null ? null : JSON.parse(raw) as StoredScene;
}

/** How many nodes the stored scene holds, or -1 before anything is stored. */
const storedNodes = () => storedScene()?.nodes.length ?? -1;

// A toolbar folds what does not fit into a menu, so the page is wide enough for every control to be on its bar.
beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(() => {
  forgetRecords();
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
  // An unmounting Stoat saves its session at once, and a closing store writes what it still holds, so the records
  // are removed after both have.
  await pause(50);
  forgetRecords();
});

/** Three colors of the document: the paper's, Start's fill, and the fill of Later, the box on the second page. */
const PAPER = '#ffffff';
const START = '#9ecae1';
const LATER = '#fcbba1';
/** Start's pose on the first page, in the page's frame. Later holds the same pose on the second. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** What the frame's fit leaves between a page and the canvas's edge, in CSS pixels: its default. */
const FIT_PADDING = 24;

/** Where a point of a page's own frame is drawn while the frame has that page fitted: scaled until the tighter axis
 *  leaves the padding, about the canvas's center. */
function fitted(at: At): At {
  const scale = Math.min(
    (CANVAS.width - 2 * FIT_PADDING) / PAGE_SIZE.width, (CANVAS.height - 2 * FIT_PADDING) / PAGE_SIZE.height,
  );
  return {
    x: CANVAS.width / 2 + (at.x - PAGE_SIZE.width / 2) * scale,
    y: CANVAS.height / 2 + (at.y - PAGE_SIZE.height / 2) * scale,
  };
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** A key pressed and let go on the page's body, where a key lands while nothing has the focus. */
function tap(key: string, code: string, chord: Chord = {}) {
  for (const type of ['keydown', 'keyup']) {
    document.body.dispatchEvent(new KeyboardEvent(type, { key, code, ...chord, bubbles: true, cancelable: true }));
  }
}

/** Ways to read and drive one rendering of Stoat. Menus and dialogs are found through `view`, whose queries search
 *  the whole page, wherever the kit mounts them. */
function controls(view: ReturnType<typeof render>) {
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  // A title of the bar is a `menuitem` too, so titles are looked for in the bar and rows in the menu.
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  const titles = () => bar.getAllByRole('menuitem').map((title) => title.textContent);
  /** Presses a title of the menu bar, and answers the menu it opens. */
  const pull = async (title: string) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    return within(await view.findByRole('menu'));
  };
  const noMenu = () => expect.poll(() => view.queryByRole('menu')).toBeNull();
  const noDialog = () => expect.poll(() => view.queryByRole('dialog')).toBeNull();
  /** Runs Save from the File menu, and answers the text of the file it wrote. */
  const save = async () => {
    disk.file = null;
    fireEvent.click((await pull('File')).getByRole('menuitem', { name: /^Save/ }));
    await expect.poll(() => disk.file).not.toBeNull();
    await noMenu();
    return disk.file!.text();
  };
  // The history is the sidebar's last panel, under the tabs. Its first row is the start of history.
  const history = () => within(view.getByRole('listbox', { name: 'History', hidden: true }));
  const entries = () => history().queryAllByRole('option', { hidden: true }).map((option) => option.textContent);
  const status = () => view.getByLabelText('File status').textContent;
  /** Opens the sidebar's list of boxes, whose rows say what the scene holds. */
  const openList = async () => {
    fireEvent.click(view.getByRole('tab', { name: 'Boxes' }));
    await view.findByRole('listbox', { name: 'Boxes' });
  };
  /** The rows of the open list with this name. A row reads its node's name, then its page's. */
  const rows = (name: string) => within(view.getByRole('listbox', { name: 'Boxes' })).queryAllByRole('option')
    .filter((option) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent === name);
  // The page strip's tabs, which share the `tab` role with the sidebar's, so they are looked for in their own list.
  const strip = () => within(view.getByRole('tablist', { name: 'Pages' }));
  const pageTabs = () => strip().queryAllByRole('tab').map((tab) => tab.textContent);
  const pageTab = (name: string) => strip().getByRole('tab', { name });
  /** The tab of the page the view is on. */
  const litTab = () => strip().queryAllByRole('tab')
    .find((tab) => tab.getAttribute('aria-selected') === 'true')?.textContent;
  return {
    view, canvas, button, titles, pull, noMenu, noDialog, save, entries, status, openList, rows, pageTabs, pageTab,
    litTab,
  };
}

/** Stoat as it mounts: the frame fits the first page, so Start is drawn where the fit puts it. Nothing is pressed. */
async function mounted() {
  const at = controls(render(<Stoat />));
  at.canvas.scrollIntoView({ block: 'center' });
  await expect.poll(() => colorAt(at.canvas, fitted(inside(START_POSE)))).toBe(START);
  return at;
}

it("runs a command on its key before any canvas is pressed, and lists the frame's commands in the palette", async () => {
  const { view, litTab } = await mounted();
  // Mod+K is a command of the app's root. The frame's dispatcher runs it with no canvas pressed.
  tap('k', 'KeyK', MOD);
  const palette = within(await view.findByRole('dialog', { name: 'Commands' }));
  const search = palette.getByRole('combobox', { name: 'Search actions' });
  const found = () => palette.queryAllByRole('option').map((option) => option.textContent ?? '');
  // The page commands are registered by the page strip, and Preferences by the frame. They are actions like any other.
  fireEvent.change(search, { target: { value: 'page' } });
  for (const label of [/^Add Page/, /^Delete Page/, /^Next Page/, /^Previous Page/]) {
    await expect.poll(found).toContainEqual(expect.stringMatching(label));
  }
  fireEvent.change(search, { target: { value: 'preferences' } });
  await expect.poll(found).toContainEqual(expect.stringMatching(/^Preferences/));
  // Enter runs the highlighted entry, and the palette closes.
  fireEvent.change(search, { target: { value: 'next page' } });
  await expect.poll(() => found()[0]).toMatch(/^Next Page/);
  expect(litTab()).toBe('Page 1');
  fireEvent.keyDown(search, { key: 'Enter' });
  await expect.poll(() => view.queryByRole('dialog')).toBeNull();
  await expect.poll(litTab).toBe('Page 2');
});

it("opens the frame's preferences dialog on Mod+comma, and its shortcut sheet on Shift+/", async () => {
  const { view, noDialog } = await mounted();
  tap(',', 'Comma', MOD);
  // The frame's dialog over Stoat's store: Stoat's schema, and the footer Stoat hands the frame for it.
  const dialog = within(await view.findByRole('dialog', { name: 'Preferences' }));
  expect(dialog.getByRole('checkbox', { name: 'Snap' })).toBeTruthy();
  expect(dialog.getByRole('button', { name: 'Reset preferences' })).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Close dialog' }));
  await noDialog();

  tap('?', 'Slash', { shiftKey: true });
  const sheet = within(await view.findByRole('dialog', { name: 'Keyboard shortcuts' }));
  const shortcuts = within(sheet.getByRole('region', { name: 'Shortcuts' }));
  const lines = () => shortcuts.getAllByRole('listitem').map((line) => line.textContent);
  // The tools Stoat published to the frame, a canvas's action, and the commands the frame's hooks bound keys to.
  await expect.poll(lines).toContainEqual(expect.stringMatching(/^Box\s*R$/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Add box\s*B$/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Save/));
  expect(lines()).toContainEqual(expect.stringMatching(/^Next Page/));
  fireEvent.click(sheet.getByRole('button', { name: 'Close dialog' }));
  await noDialog();
});

it("draws the menu bar in the frame's order, each title with a row that runs", async () => {
  const { view, titles, pull, noMenu, noDialog, entries, status, openList, rows, pageTabs } = await mounted();
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  expect(titles()).toEqual(['File', 'Edit', 'View', 'Arrange', 'Page', 'Help']);

  fireEvent.click((await pull('Edit')).getByRole('menuitem', { name: /^Add box/ }));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Add box']);
  await noMenu();

  // Arrange lists the kit's arranging actions, which act on the selection: here Start and the group beside it.
  await openList();
  fireEvent.click(rows('Start')[0]);
  fireEvent.click(rows('Group (Work, Done)')[0], EXTEND);
  await expect.poll(() => rows('Start')[0].getAttribute('aria-selected')).toBe('true');
  const group = (await pull('Arrange')).getByRole('menuitem', { name: /^Group/ });
  await expect.poll(() => group.getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(group);
  await expect.poll(() => entries().length).toBe(3);
  await noMenu();

  // A View row is a value, read and written in Stoat's preferences: the bar is the kit's, bound to the store.
  fireEvent.click((await pull('View')).getByRole('menuitemradio', { name: /^Roomy/ }));
  await expect.poll(() => app.getAttribute('data-wzl-density')).toBe('roomy');
  await noMenu();

  fireEvent.click((await pull('Page')).getByRole('menuitem', { name: /^Add Page/ }));
  await expect.poll(pageTabs).toEqual(['Page 1', 'Page 2', 'Page 3']);
  await noMenu();

  fireEvent.click((await pull('Help')).getByRole('menuitem', { name: /^Keyboard shortcuts/ }));
  const sheet = within(await view.findByRole('dialog', { name: 'Keyboard shortcuts' }));
  fireEvent.click(sheet.getByRole('button', { name: 'Close dialog' }));
  await noDialog();

  // The File menu holds the frame's own command beside Stoat's three, and New puts the first document back.
  const file = await pull('File');
  expect(file.getByRole('menuitem', { name: /^Preferences/ })).toBeTruthy();
  fireEvent.click(file.getByRole('menuitem', { name: /^New/ }));
  await expect.poll(status).toBe('New document');
  await expect.poll(entries).toEqual(['Earliest retained state']);
  expect(pageTabs()).toEqual(['Page 1', 'Page 2']);
  await noMenu();
});

it('leaves B to the Arrange keymap while it is open, and adds a box with it otherwise', async () => {
  const { view, entries, openList, rows } = await mounted();
  await openList();
  fireEvent.click(rows('Start')[0]);
  fireEvent.click(rows('Group (Work, Done)')[0], EXTEND);
  await expect.poll(() => rows('Group (Work, Done)')[0].getAttribute('aria-selected')).toBe('true');
  // The kit's hint is a live region, named for its keymap only while one is open, so it is found by its class.
  const keymap = () => view.container.querySelector('.stoat-keymap')!.textContent;
  const before = entries();
  tap('a', 'KeyA');
  await expect.poll(keymap).toContain('Arrange');
  // Inside the keymap B is Align Bottom. "Add box" is a root action on B, and the frame leaves the key to the keymap.
  tap('b', 'KeyB');
  await expect.poll(entries).toEqual([...before, 'Align']);
  await expect.poll(keymap).toBe('');
  tap('b', 'KeyB');
  await expect.poll(entries).toEqual([...before, 'Align', 'Add box']);
});

it('keeps the session: an edit is stored a moment later, and a second Boxes opens on it and can undo it', async () => {
  const first = await mounted();
  // The first save follows the mount: the document as it opened, stamped with when it was stored.
  await expect.poll(storedNodes, SOON).toBeGreaterThan(0);
  const opening = storedNodes();
  expect(typeof storedScene()!.savedAt).toBe('number');
  fireEvent.click(first.button('Add box'));
  await expect.poll(first.entries).toEqual(['Earliest retained state', 'Add box']);
  await expect.poll(storedNodes, SOON).toBeGreaterThan(opening);
  // The undo stack is stored under its own key, after the scene it is paired with.
  await expect.poll(() => localStorage.getItem(SESSION.historyKey) ?? '', SOON).toContain('Add box');

  first.view.unmount();
  await pause(50);
  const again = await mounted();
  await expect.poll(again.entries).toEqual(['Earliest retained state', 'Add box']);
  await again.openList();
  expect(again.rows('Box 1')).toHaveLength(1);
  // The stack was restored onto the scene it was saved beside, so the edit of the last visit is undone in this one.
  fireEvent.click(again.button('Undo'));
  await expect.poll(() => again.rows('Box 1')).toHaveLength(0);
});

it('starts a new document on Alt+N, which the session then holds', async () => {
  const first = await mounted();
  await expect.poll(storedNodes, SOON).toBeGreaterThan(0);
  const opening = storedNodes();
  fireEvent.click(first.button('Add box'));
  await expect.poll(storedNodes, SOON).toBeGreaterThan(opening);

  tap('n', 'KeyN', { altKey: true });
  await expect.poll(first.status).toBe('New document');
  // New is a load, as Open is: the first document, with no history.
  await expect.poll(first.entries).toEqual(['Earliest retained state']);
  await first.openList();
  expect(first.rows('Box 1')).toHaveLength(0);
  expect(first.rows('Start')).toHaveLength(1);
  await expect.poll(storedNodes, SOON).toBe(opening);

  first.view.unmount();
  await pause(50);
  const again = await mounted();
  await again.openList();
  expect(again.rows('Box 1')).toHaveLength(0);
  expect(again.entries()).toEqual(['Earliest retained state']);
});

it('writes a file on Mod+S and reads it back on Mod+O, with the history saved in it', async () => {
  const { button, entries, status, openList, rows } = await mounted();
  fireEvent.click(button('Add box'));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Add box']);
  tap('s', 'KeyS', MOD);
  await expect.poll(() => disk.file).not.toBeNull();

  tap('n', 'KeyN', { altKey: true });
  await expect.poll(status).toBe('New document');
  await openList();
  expect(rows('Box 1')).toHaveLength(0);

  tap('o', 'KeyO', MOD);
  await expect.poll(status).toBe('Opened stoat.json, history restored');
  expect(rows('Box 1')).toHaveLength(1);
  expect(entries()).toEqual(['Earliest retained state', 'Add box']);
});

it("lists the pages in the strip, where a tab goes to its page, + adds one, and a tab's menu deletes one", async () => {
  const { view, canvas, button, noMenu, entries, pageTabs, pageTab, litTab } = await mounted();
  expect(pageTabs()).toEqual(['Page 1', 'Page 2']);
  expect(litTab()).toBe('Page 1');
  // A press on a tab fits its page. Later holds Start's pose on the second page, so it is drawn where Start was.
  fireEvent.click(pageTab('Page 2'));
  await expect.poll(litTab).toBe('Page 2');
  await expect.poll(() => colorAt(canvas, fitted(inside(START_POSE)))).toBe(LATER);
  // Page Up and Page Down are the frame's page commands, on the keys it binds.
  tap('PageUp', 'PageUp');
  await expect.poll(litTab).toBe('Page 1');
  await expect.poll(() => colorAt(canvas, fitted(inside(START_POSE)))).toBe(START);
  tap('PageDown', 'PageDown');
  await expect.poll(litTab).toBe('Page 2');
  tap('PageUp', 'PageUp');
  await expect.poll(litTab).toBe('Page 1');

  // + adds a page after the one in view, at its size, as one entry, and goes to it. A page with no name of its own
  // is named for its place, so the new one is Page 2, and it is empty.
  const before = entries();
  fireEvent.click(button('Add page'));
  await expect.poll(pageTabs).toEqual(['Page 1', 'Page 2', 'Page 3']);
  expect(entries()).toEqual([...before, 'Add page']);
  await expect.poll(litTab).toBe('Page 2');
  await expect.poll(() => colorAt(canvas, fitted(inside(START_POSE)))).toBe(PAPER);

  // A right-click on a tab opens the tab's own menu, which runs Delete Page on that tab's page.
  const at = pageTab('Page 2').getBoundingClientRect();
  fireEvent.contextMenu(pageTab('Page 2'), { clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 });
  fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitem', { name: /^Delete Page/ }));
  await expect.poll(pageTabs).toEqual(['Page 1', 'Page 2']);
  expect(entries()).toEqual([...before, 'Add page', 'Delete page']);
  await noMenu();
});

it('saves a file that holds nothing of the session or the frame', async () => {
  const { button, save, entries } = await mounted();
  fireEvent.click(button('Add box'));
  await expect.poll(entries).toEqual(['Earliest retained state', 'Add box']);
  const text = await save();
  const file = JSON.parse(text) as { scene: Record<string, unknown> } & Record<string, unknown>;
  // The envelope Chapter 11 saved: a format, a version, the scene, and its history. The scene has its four parts.
  expect(Object.keys(file).sort()).toEqual(['format', 'history', 'scene', 'version']);
  expect(Object.keys(file.scene).sort()).toEqual(['doc', 'nodes', 'systemLayers', 'version']);
  // The session's scene is the file's scene under a stamp, and the stamp stays in the session.
  const unstamped = () => {
    const stored: Record<string, unknown> = { ...storedScene() };
    delete stored.savedAt;
    return stored;
  };
  await expect.poll(unstamped, SOON).toEqual(file.scene);
  for (const word of ['savedAt', 'stoat.session', 'stoat.prefs']) expect(text).not.toContain(word);
});

type FileNode = { id: string; parent?: string; page?: unknown; pageRun?: unknown; pose: Box };

/** A Stoat file of the first document, as `change` leaves it, for the next Open to read. */
function fileOf(change: (scene: ReturnType<typeof createFirstScene>) => void = () => {}) {
  const scene = createFirstScene();
  change(scene);
  return encodeSceneDocument(scene) as unknown as { scene: { nodes: FileNode[] } };
}
const offer = (file: unknown) => { disk.file = new Blob([JSON.stringify(file)]); };

it('adds a first page of Stoat\'s own size to a file opened with no pages', async () => {
  const { button, save, status, pageTabs } = await mounted();
  // The first document without its pages, its page run, or anything on them: a file from before Chapter 23.
  const file = fileOf();
  const gone = new Set(file.scene.nodes.filter((node) => node.page || node.pageRun).map((node) => node.id));
  for (let grew = true; grew;) {
    grew = false;
    for (const node of file.scene.nodes) {
      if (node.parent && gone.has(node.parent) && !gone.has(node.id)) { gone.add(node.id); grew = true; }
    }
  }
  file.scene.nodes = file.scene.nodes.filter((node) => !gone.has(node.id));
  offer(file);
  tap('o', 'KeyO', MOD);
  await expect.poll(status).toMatch(/^Opened stoat\.json/);
  await expect.poll(pageTabs).toEqual([]);
  fireEvent.click(button('Add page'));
  await expect.poll(pageTabs).toEqual(['Page 1']);
  const pages = (JSON.parse(await save()) as { scene: { nodes: FileNode[] } }).scene.nodes.filter((node) => node.page);
  expect(pages.map((node) => ({ width: node.pose.width, height: node.pose.height }))).toEqual([PAGE_SIZE]);
});

it('opens a file whose first page is hidden on the first page it shows', async () => {
  const { canvas, status } = await mounted();
  offer(fileOf((scene) => scene.setHidden(ID.page1, true)));
  tap('o', 'KeyO', MOD);
  await expect.poll(status).toMatch(/^Opened stoat\.json/);
  await expect.poll(() => colorAt(canvas, fitted(inside(START_POSE)))).toBe(LATER);
});

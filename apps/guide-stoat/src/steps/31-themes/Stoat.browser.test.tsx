import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { cursorFor, haloFitsInBox } from '@weasel-js/cursor';
import { resolveTheme, weaselTheme, type ColorMode, type Theme } from '@weasel-js/theme';
import { icons as stoatIcons } from '../../icons.table';
import { Stoat } from './Stoat';
import { LINK_CURSOR, LINK_GLYPH } from './cursors';
import { stoatTheme } from './theme';

// The browser's own download can't be driven from a test: Save hands its file here.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
}));

type At = { x: number; y: number };
type Box = At & { width: number; height: number };

/** The preferences a test here may write: the two this step adds, and the shell's, which a mounted Stoat writes. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** What `localStorage` holds for a leaf: the value the store wrote, stamped with its schema version. */
function storedAt(path: string): unknown {
  const raw = localStorage.getItem(`stoat.prefs.${path}`);
  return raw === null ? undefined : (JSON.parse(raw) as { value: unknown }).value;
}

/** Every test shares the page's `localStorage`, so those records are removed around each one. With none, the mode
 *  is the leaf's default, dark, whatever scheme the machine running the test prefers. */
function forgetLeaves() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
}

// A toolbar folds what does not fit into a menu, so the page is wide enough for every control to be on its bar.
beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(() => {
  forgetLeaves();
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
  forgetLeaves();
});

/** Two colors of the document, which no theme changes: the paper's, and Start's fill. */
const PAPER = '#ffffff';
const START = '#9ecae1';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** Start's connection handle: 20 pixels off the middle of its right edge. */
const ON_HANDLE: At = { x: START_POSE.x + START_POSE.width + 20, y: START_POSE.y + START_POSE.height / 2 };
/** The middle of Work, which sits at (10, 10) in the group at (210, 30) and is as large as Start. */
const WORK_CENTER: At = { x: 210 + 10 + START_POSE.width / 2, y: 30 + 10 + START_POSE.height / 2 };
/** A point of the first page with only paper on it: left of the backdrop and the lane, between two grid lines. */
const ON_PAPER: At = { x: 10, y: 150 };

/** Every token of a theme at a mode, by custom property name. Stoat's own tokens are in its record beside the kit's. */
const tokensOf = (theme: Theme, mode: ColorMode) => resolveTheme(theme, { mode }) as Readonly<Record<string, string>>;

/** A CSS color as the browser computes it: `rgb(r, g, b)`, the form a computed style reports. */
function rgbOf(css: string): string {
  const probe = document.createElement('span');
  probe.style.color = css;
  document.body.append(probe);
  const rgb = getComputedStyle(probe).color;
  probe.remove();
  return rgb;
}

/** A CSS color as `#rrggbb`, the form a canvas pixel is read in. */
function hexOf(css: string): string {
  const channels = rgbOf(css).match(/\d+/g) ?? [];
  return `#${channels.slice(0, 3).map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** What an element's style computes a custom property to. */
const tokenAt = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/** The point a share `t` of the way from `a` to `b`. */
const between = (a: At, b: At, t: number): At => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The image of a baked cursor: the data URI inside its `url("…")`. */
const imageOf = (cursor: string) => /^url\("([^"]+)"\)/.exec(cursor)?.[1] ?? '';

/** A pointer event of the one mouse these tests use, at a point of the canvas, with a button held or not. */
function point(canvas: HTMLCanvasElement, type: string, at: At, held = type !== 'pointerup') {
  const rect = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: held ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
}

/** Ways to read and drive one rendering of Stoat. Menus are found through `view`, whose queries search the whole
 *  page, wherever the kit mounts them. */
function controls(view: ReturnType<typeof render>) {
  const canvas = view.container.querySelector('canvas')!;
  /** The element Stoat's theme is applied to: the provider's own, which is the app's layout element. */
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  /** Chooses a mode on the File toolbar's switch, a group of radios, and waits for the theme to be applied at it. */
  const choose = async (mode: 'Light' | 'Dark') => {
    fireEvent.click(view.getByRole('radio', { name: mode }));
    await expect.poll(() => app.getAttribute('data-wzl-mode')).toBe(mode.toLowerCase());
  };
  /** Opens a menu of the menu bar, and answers its panel. */
  const openMenu = async (title: string) => {
    const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    return view.findByRole('menu');
  };
  /** Runs Save from the File menu, and answers the text of the file it wrote. */
  const save = async () => {
    disk.file = null;
    fireEvent.click(within(await openMenu('File')).getByRole('menuitem', { name: /^Save/ }));
    await expect.poll(() => disk.file).not.toBeNull();
    await expect.poll(() => view.queryByRole('menu')).toBeNull();
    return disk.file!.text();
  };
  // The history is the sidebar's last panel, under the tabs.
  const history = () => within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history().queryAllByRole('option').map((option) => option.textContent);
  /** Selects Start from the list of boxes, then waits for the canvas to paint its handle in `color`. */
  const selectStart = async (color: string) => {
    fireEvent.click(view.getByRole('tab', { name: 'Boxes' }));
    const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
    fireEvent.click(list.getAllByRole('option').find((row) => row.textContent?.startsWith('Start'))!);
    await expect.poll(() => colorAt(canvas, ON_HANDLE)).toBe(color);
  };
  return { view, canvas, app, button, choose, openMenu, save, entries, selectStart };
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page. */
async function atHome() {
  const at = controls(render(<Stoat />));
  at.canvas.scrollIntoView({ block: 'center' });
  fireEvent.click(at.button('100%'));
  await expect.poll(() => colorAt(at.canvas, inside(START_POSE))).toBe(START);
  return at;
}

it('pins the workspace in light mode only, and names its own tokens by reference', () => {
  const [dark, light] = [tokensOf(stoatTheme, 'dark'), tokensOf(stoatTheme, 'light')];
  // A `by` that names one mode supplies that mode. In the other, the theme it extends answers.
  expect(light['--wzl-workspace-surface']).not.toBe(tokensOf(weaselTheme, 'light')['--wzl-workspace-surface']);
  expect(dark['--wzl-workspace-surface']).toBe(tokensOf(weaselTheme, 'dark')['--wzl-workspace-surface']);
  // A reference follows the token it names through both modes, and a token nothing pinned is the kit's.
  for (const tokens of [dark, light]) expect(tokens['--wzl-stoat-chrome']).toBe(tokens['--wzl-accent']);
  expect(light['--wzl-stoat-chrome']).not.toBe(dark['--wzl-stoat-chrome']);
  expect(light['--wzl-surface']).toBe(tokensOf(weaselTheme, 'light')['--wzl-surface']);
});

it('applies its theme at the mode chosen, to the app and to a menu the kit mounts in it', async () => {
  const { canvas, app, button, choose, openMenu } = await atHome();
  const [dark, light] = [tokensOf(stoatTheme, 'dark'), tokensOf(stoatTheme, 'light')];
  // The provider's element wears the theme's name and a value for each axis, and a kit control inside it computes
  // each token to what the theme resolves it to there.
  expect(app.getAttribute('data-wzl-theme')).toBe('stoat');
  expect(app.getAttribute('data-wzl-mode')).toBe('dark');
  expect(app.getAttribute('data-wzl-density')).toBe('comfortable');
  expect(rgbOf(tokenAt(button('Save'), '--wzl-surface'))).toBe(rgbOf(dark['--wzl-surface']));
  expect(getComputedStyle(app).backgroundColor).toBe(rgbOf(dark['--wzl-surface']));
  expect(getComputedStyle(canvas).backgroundColor).toBe(rgbOf(dark['--wzl-workspace-surface']));

  // The switch writes a preference, and the theme is applied again at the new mode: same elements, other values.
  await choose('Light');
  await expect.poll(() => storedAt('appearance.mode')).toBe('light');
  expect(rgbOf(light['--wzl-surface'])).not.toBe(rgbOf(dark['--wzl-surface']));
  await expect.poll(() => rgbOf(tokenAt(button('Save'), '--wzl-surface'))).toBe(rgbOf(light['--wzl-surface']));
  expect(getComputedStyle(app).backgroundColor).toBe(rgbOf(light['--wzl-surface']));
  // The canvas's background is CSS, so the workspace around the page follows with the rest: here, to Stoat's pin.
  expect(getComputedStyle(canvas).backgroundColor).toBe(rgbOf(light['--wzl-workspace-surface']));

  // A menu is mounted in the provider's element, so it is in light mode with the app.
  const menu = await openMenu('View');
  expect(menu.closest('[data-wzl-theme]')).toBe(app);
  expect(rgbOf(tokenAt(menu, '--wzl-surface'))).toBe(rgbOf(light['--wzl-surface']));
  expect(getComputedStyle(menu).colorScheme).toBe('light');
  // The View menu's rows are the same leaves: the mode's row is checked, and the density's row sets the other axis.
  expect(within(menu).getByRole('menuitemradio', { name: /^Light/ }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(within(menu).getByRole('menuitemradio', { name: /^Roomy/ }));
  await expect.poll(() => app.getAttribute('data-wzl-density')).toBe('roomy');
  expect(app.getAttribute('data-wzl-mode')).toBe('light');
});

it("paints the connection handle from the theme, and leaves the document's colors alone", async () => {
  const { view, canvas, choose, selectStart } = await atHome();
  const chrome = (mode: ColorMode) => hexOf(tokensOf(stoatTheme, mode)['--wzl-stoat-chrome']);
  expect(chrome('light')).not.toBe(chrome('dark'));
  // The handle is chrome Stoat paints itself, in a token of its theme.
  await selectStart(chrome('dark'));
  expect(colorAt(canvas, ON_PAPER)).toBe(PAPER);

  // In light mode the canvas is handed the token's new value and asked for a frame.
  await choose('Light');
  await expect.poll(() => colorAt(canvas, ON_HANDLE)).toBe(chrome('light'));
  // The paper and a box's fill are the document's: they are what they were.
  expect(colorAt(canvas, ON_PAPER)).toBe(PAPER);
  expect(colorAt(canvas, inside(START_POSE))).toBe(START);
  // Nothing was mounted again to get there: the canvas is the element it was.
  expect(view.container.querySelector('canvas')).toBe(canvas);

  await choose('Dark');
  await expect.poll(() => colorAt(canvas, ON_HANDLE)).toBe(chrome('dark'));
});

it("draws the box tool's button with Stoat's own glyph", async () => {
  const { button } = await atHome();
  const drawn = button('Box');
  // The table's body for the name, as the browser writes that markup back.
  const own = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  own.innerHTML = stoatIcons.icons.box.body;
  expect(drawn.innerHTML).toContain(own.innerHTML);
  // The rounded outline is Stoat's: the kit's rectangle glyph has square corners.
  expect(drawn.querySelector('svg rect[rx]')).not.toBeNull();
});

it("shows Stoat's own cursor while a link is dragged, and the kit's marked crosshair under the box tool", async () => {
  // Every path's paint, the white halo included, is inside the glyph's box, so the baked image clips none of it.
  expect(haloFitsInBox(LINK_GLYPH)).toBe(true);
  const { canvas, button, entries, selectStart } = await atHome();
  await selectStart(hexOf(tokensOf(stoatTheme, 'dark')['--wzl-stoat-chrome']));
  const before = entries();

  // A press on the handle and a move toward Work: the connect action is in flight, and its `activeCursor` shows.
  await act(async () => {
    point(canvas, 'pointerdown', ON_HANDLE);
    for (let i = 1; i <= 8; i++) point(canvas, 'pointermove', between(ON_HANDLE, WORK_CENTER, i / 8));
  });
  expect(imageOf(LINK_CURSOR)).not.toBe('');
  await expect.poll(() => canvas.style.cursor).toContain(imageOf(LINK_CURSOR));
  // The keyword after the image is what a browser refusing the image shows.
  expect(canvas.style.cursor).toContain('crosshair');
  await act(async () => point(canvas, 'pointerup', WORK_CENTER));
  await expect.poll(entries).toEqual([...before, 'Connect']);

  // The box tool's cursor is one the kit ships: the crosshair with the rectangle mark, baked the same way.
  const shipped = imageOf(cursorFor('crosshair', { mark: 'rect', fallback: 'crosshair' }));
  expect(shipped).not.toBe(imageOf(LINK_CURSOR));
  fireEvent.click(button('Box'));
  await act(async () => point(canvas, 'pointermove', ON_PAPER, false));
  await expect.poll(() => canvas.style.cursor).toContain(shipped);
});

it('saves the same file whatever the theme is applied at', async () => {
  const { app, choose, openMenu, save } = await atHome();
  const before = await save();
  await choose('Light');
  fireEvent.click(within(await openMenu('View')).getByRole('menuitemradio', { name: /^Compact/ }));
  await expect.poll(() => app.getAttribute('data-wzl-density')).toBe('compact');
  await expect.poll(() => [storedAt('appearance.mode'), storedAt('appearance.density')]).toEqual(['light', 'compact']);
  // The mode and the density are this person's, so they are preferences: the file is the same to the byte.
  const after = await save();
  expect(after).toBe(before);
  expect(after).not.toContain('appearance');
});

import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

afterEach(cleanup);

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type At = { x: number; y: number };
type Mods = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };

/** The key that adds a box to the selection: Cmd on Apple platforms, Ctrl elsewhere. Shift selects a range. */
const EXTEND: Mods = /Mac|iPhone|iPad/.test(navigator.platform) ? { metaKey: true } : { ctrlKey: true };

/** Start's fill. */
const START = '#9ecae1';
/** The second added box's fill. */
const BOX_2 = '#fdd0a2';
/** On Start, clear of its label's text. */
const ON_START = { x: 60, y: 110 };
/** Inside Start's opening place, near its top-left corner. */
const START_CORNER = { x: 60, y: 50 };
/** Inside the second added box, near its top-left corner, clear of its label: it opens at (180, 180). */
const ON_BOX_2 = { x: 195, y: 205 };
/** Where the second added box's top-left corner lands when it is aligned left to Start, at x = 40. */
const BOX_2_ALIGNED = { x: 50, y: 190 };

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to click either canvas, press keys, and read the
 *  history and the open keymap. */
async function atHome() {
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  /** What a button's tooltip says, once focus from the keyboard has opened it. */
  const tip = async (name: string) => {
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => button(name).focus());
    const starts = () => within(document.body).queryAllByRole('tooltip').map((t) => t.textContent ?? '').find((t) => t.startsWith(name));
    await expect.poll(starts).toBeDefined();
    return starts()!;
  };
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, START_CORNER.x, START_CORNER.y)).toBe(START);
  /** A click at a CSS-pixel point of `on`, with the modifiers in `mods` held. */
  const click = (on: HTMLCanvasElement, at: At, mods: Mods = {}) => {
    const rect = on.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) {
      on.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
      }));
    }
  };
  /** A key pressed and let go: a tap. */
  const tap = (key: string) => {
    const code = `Key${key.toUpperCase()}`;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
    }
  };
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  // The kit's hint is a live region, named for its keymap only while one is open, so it is found by its class.
  const keymap = () => view.container.querySelector('.stoat-keymap')!.textContent;
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  /** Adds two boxes with B, then selects Start and the second of them on the main canvas. */
  const selectStartAndBox2 = async () => {
    const before = entries();
    tap('b');
    tap('b');
    await expect.poll(entries).toEqual([...before, 'Add box', 'Add box']);
    await expect.poll(() => color(ON_BOX_2)).toBe(BOX_2);
    click(canvas, ON_START);
    click(canvas, ON_BOX_2, EXTEND);
    // The list marks each selected row.
    await expect.poll(() => within(view.getByRole('listbox', { name: 'Boxes' })).queryAllByRole('option', { selected: true }).length).toBe(2);
  };
  return { canvas, overview, tip, click, tap, entries, keymap, color, selectStartAndBox2 };
}

it("runs a key binding before anything is pressed, and names the keys in the buttons' tooltips", async () => {
  const { tap, entries, tip } = await atHome();
  // The main canvas claims the keys on mount, so B reaches Add box with no press in it first.
  const before = entries();
  tap('b');
  await expect.poll(entries).toEqual([...before, 'Add box']);
  // Each button reads its key back from its action's bindings, and its tooltip says it after the action's name.
  expect(await tip('Add box')).toMatch(/^Add box \(.*B\)/);
  expect(await tip('Undo')).toMatch(/^Undo \(.*Z\)/);
});

it('opens the Arrange keymap with A, and aligns left with L', async () => {
  const { tap, entries, keymap, color, selectStartAndBox2 } = await atHome();
  await selectStartAndBox2();
  const before = entries();
  tap('a');
  await expect.poll(keymap).toContain('Arrange');
  // Inside the keymap L is Align Left; a tapped keymap closes after the one key.
  tap('l');
  await expect.poll(entries).toEqual([...before, 'Align']);
  await expect.poll(() => color(BOX_2_ALIGNED)).toBe(BOX_2);
  expect(color(ON_BOX_2)).not.toBe(BOX_2);
  await expect.poll(keymap).toBe('');
});

it('waits until a drag ends before aligning, so A and T mid-move write no Align under the move', async () => {
  const { canvas, tap, entries, selectStartAndBox2 } = await atHome();
  await selectStartAndBox2();
  const before = entries();
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: At) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  pointer('pointerdown', ON_START);
  pointer('pointermove', { x: ON_START.x + 20, y: ON_START.y + 10 });
  pointer('pointermove', { x: ON_START.x + 40, y: ON_START.y + 20 });
  tap('a');
  tap('t');
  pointer('pointermove', { x: ON_START.x + 50, y: ON_START.y + 30 });
  pointer('pointerup', { x: ON_START.x + 50, y: ON_START.y + 30 });
  await expect.poll(entries).toEqual([...before, 'Move']);
});

it('sends the keys to the canvas last pressed, and keeps the keymap to its own canvas', async () => {
  const { overview, click, tap, entries, keymap, color, selectStartAndBox2 } = await atHome();
  // The overview draws the same scene over its own page: somewhere along this row of it is Start's fill. A canvas
  // paints only while it is on screen, and the test's window is narrower than the app, so bring it into view first.
  overview.scrollIntoView({ inline: 'end' });
  // The frame that shows it took a loaded CI runner past the default second.
  await expect.poll(() => Array.from({ length: 50 }, (_, i) => colorAt(overview, 30 + i, 49)).includes(START), { timeout: 15_000 }).toBe(true);
  window.scrollTo(0, 0);
  await selectStartAndBox2();
  const before = entries();
  // A Shift-click on empty overview takes the keys and leaves the selection alone.
  click(overview, { x: 235, y: 125 }, { shiftKey: true });
  tap('a');
  tap('l');
  // The overview has no Arrange keymap, so A and L do nothing there; B still adds a box, an action of the app's root.
  tap('b');
  await expect.poll(entries).toEqual([...before, 'Add box']);
  expect(keymap()).toBe('');
  expect(color(ON_BOX_2)).toBe(BOX_2);
});

it('keeps the panels in a narrow frame, and fits the whole page beside them', async () => {
  await page.viewport(600, 700);
  const view = render(<div style={{ height: 700 }}><Stoat /></div>);
  const stage = view.container.querySelector<HTMLElement>('.stoat-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  // The seam at its left end asks for the widest sidebar.
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key: 'End' });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBe(stage.clientWidth);
  // The canvas learns its new size from a resize observer, a frame after layout; Fit page fits the size it knows.
  await expect.poll(() => canvas.width).toBe(Math.round(stage.clientWidth * devicePixelRatio));
  expect(stage.clientWidth).toBeLessThan(560);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(600);

  // Just inside each of the page's corners the canvas shows the page, and in its margin it shows nothing.
  fireEvent.click(view.getByRole('button', { name: 'Fit page' }));
  const { width, height } = canvas.getBoundingClientRect();
  const scale = (width - 32) / 600;
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => (
    { x: width / 2 + x * (300 * scale - 4), y: height / 2 + y * (150 * scale - 4) })));
  const onPage = () => corners.map(({ x, y }) => colorAt(canvas, x, y) !== colorAt(canvas, 4, height / 2));
  await expect.poll(onPage).toEqual([true, true, true, true]);
});

it('keeps the log and the panels in reach in a short frame', async () => {
  await page.viewport(900, 300);
  const view = render(<div style={{ height: 300 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const log = view.getByRole('list', { name: /^Dispatches/ });
  await expect.poll(() => log.clientHeight).toBeGreaterThanOrEqual(96);
  app.scrollTop = app.scrollHeight;
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(app.getBoundingClientRect().bottom);
  expect(view.getByRole('complementary', { name: 'Panels' }).clientHeight).toBeGreaterThanOrEqual(320);
});

it('gives the stage nothing to scroll when the caption is panned past its edge', async () => {
  await atHome();
  const stage = document.querySelector<HTMLElement>('.stoat-stage')!;
  const caption = stage.querySelector<HTMLElement>('.stoat-page-caption')!;
  caption.style.setProperty('--at-x', '540px');
  expect(caption.getBoundingClientRect().right).toBeGreaterThan(stage.getBoundingClientRect().right);
  stage.scrollLeft = 100;
  expect(stage.scrollLeft).toBe(0);
});

it.each([
  [832, 'Home', false], [480, 'Home', false], [400, 'End', true],
])('keeps the whole overview in the panels in a %ipx frame, the seam sent %s', async (width, key, stacked) => {
  await page.viewport(width, 800);
  const view = render(<div style={{ width, height: 800 }}><Stoat /></div>);
  const body = view.container.querySelector<HTMLElement>('.stoat-body')!;
  const panels = view.getByRole('complementary', { name: 'Panels' });
  await expect.poll(() => body.clientWidth).toBeGreaterThan(0);
  if (!stacked) fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key });
  await expect.poll(() => body.hasAttribute('data-stacked')).toBe(stacked);
  await expect.poll(() => panels.scrollWidth).toBe(panels.clientWidth);
  expect(panels.clientWidth).toBeGreaterThanOrEqual(240);
  expect(panels.getBoundingClientRect().right).toBeLessThanOrEqual(body.getBoundingClientRect().right);
});

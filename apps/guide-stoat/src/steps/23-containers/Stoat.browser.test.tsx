import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

afterEach(() => {
  cleanup();
  disk.file = null;
});

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

type At = { x: number; y: number };

/** Start's fill. */
const START = '#9ecae1';
/** The first and second added boxes' fills. */
const BOX_1 = '#dadaeb';
const BOX_2 = '#fdd0a2';
/** The lane's own fill, where no box covers it. */
const LANE_FILL = '#f2f0f7';
/** The backdrop behind the first page's boxes. */
const BACKDROP = '#eef2f7';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE = { x: 40, y: 40, width: 120, height: 80 };
/** The lane's pose on the first page. */
const LANE = { x: 20, y: 170, width: 560, height: 120 };
/** A box's size. */
const BOX = { width: 120, height: 80 };
/** How far into a box a pixel is read: clear of its rounded corner, its label, a selection's handles, and the
 *  grid's lines. */
const INSET = 13;
/** Inside Start where it opens. */
const IN_START = { x: START_POSE.x + INSET, y: START_POSE.y + INSET };

/** Inside the box in slot `index` of a lane holding `count`: the lane's row of slots divides its width evenly, and
 *  each box is centered on its slot. */
function inSlot(index: number, count: number): At {
  const center = LANE.x + ((index + 0.5) * LANE.width) / count;
  return { x: center - BOX.width / 2 + INSET, y: LANE.y + (LANE.height - BOX.height) / 2 + INSET };
}

/** Stoat at 100%, where a world unit is a CSS pixel on the first page, with ways to drag on the canvas, press
 *  keys, and read the history, the list of boxes, and the pages' captions. */
async function atHome() {
  // Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points above.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  fireEvent.click(button('100%'));
  await expect.poll(() => color(IN_START)).toBe(START);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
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
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  /** The row of the "Boxes" list for the node with this name: a row reads its node's name, then its page's. */
  const named = (name: string) => new RegExp(`^${name}`);
  const row = (name: string) => list.getByRole('option', { name: named(name) });
  /** The page the row with this name says its node is on. */
  const pageOf = (name: string) => row(name).querySelector('.stoat-list-page')!.textContent;
  const captions = () => Array.from(view.container.querySelectorAll('.stoat-page-caption'), (el) => el.textContent);
  const status = view.getByRole('status', { name: 'File status' });
  return { view, button, color, drag, tap, entries, list, named, row, pageOf, captions, status };
}

it('lays out the boxes added to the lane, each with the room made for it in its own entry', async () => {
  const { button, color, tap, entries } = await atHome();
  const opening = entries();
  expect(color(inSlot(0, 1))).toBe(LANE_FILL);

  // The box is added past the lane's right edge; the lane's layout puts it in the one slot, mid-lane.
  tap('b');
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);

  // A second box takes the last of two slots, and the first moves over to the other.
  tap('b');
  await expect.poll(() => color(inSlot(1, 2))).toBe(BOX_2);
  expect(color(inSlot(0, 2))).toBe(BOX_1);
  expect(color(inSlot(0, 1))).toBe(LANE_FILL);
  await expect.poll(entries).toEqual([...opening, 'Add box', 'Add box']);

  // The move was written inside the second box's entry, so one undo takes the box away and puts the first back.
  fireEvent.click(button('Undo'));
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);
  expect(color(inSlot(1, 2))).toBe(LANE_FILL);
});

it('drops a dragged box into the lane, which places it and moves the box already there, as one entry', async () => {
  const { color, drag, tap, entries } = await atHome();
  tap('b');
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);

  // 150 down takes Start's center from the backdrop into the lane, left of the box in it. Start lands in the first
  // of two slots wherever in the lane it is let go, and the other box takes the second.
  const before = entries();
  const press = { x: START_POSE.x + 20, y: START_POSE.y + 20 };
  drag(press, { x: press.x, y: press.y + 150 });
  await expect.poll(() => color(inSlot(0, 2))).toBe(START);
  await expect.poll(() => color(inSlot(1, 2))).toBe(BOX_1);
  expect(color(IN_START)).toBe(BACKDROP);
  await expect.poll(() => entries().length).toBe(before.length + 1);
});

it("shows a box's place in its own container's frame and units", async () => {
  const { view, color, tap, list, named, row, pageOf } = await atHome();
  const inspector = within(view.getByRole('group', { name: 'Inspector' }));
  const x = async () => (await inspector.findByLabelText('X') as HTMLInputElement).value;
  const shownIn = (unit: string) => inspector.queryAllByText(unit).length > 0;
  tap('b');
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);
  await list.findByRole('option', { name: named('Box 1') });
  expect(pageOf('Start')).toBe('Page 1');
  expect(pageOf('Box 1')).toBe('Page 1');
  expect(pageOf('Later')).toBe('Page 2');

  // Later is drawn a page to the right of Start, and holds the same pose: (40, 40) in its page's frame.
  fireEvent.click(row('Later'));
  await expect.poll(x).toBe(String(START_POSE.x));
  expect(shownIn('px')).toBe(true);
  expect(shownIn('mm')).toBe(false);

  // The one slot puts the box's left edge 220 world units into the lane, whose scope shows 4 units as a millimeter.
  fireEvent.click(row('Box 1'));
  await expect.poll(x).toBe(String((LANE.width - BOX.width) / 2 / 4));
  expect(shownIn('mm')).toBe(true);
});

it('adds a page as one entry, placed by the page run', async () => {
  const { button, entries, captions } = await atHome();
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  const before = entries();
  fireEvent.click(button('Add page'));
  await expect.poll(entries).toEqual([...before, 'Add page']);
  await expect.poll(captions).toEqual(['Page 1', 'Page 2', 'Page 3']);
  fireEvent.click(button('Undo'));
  await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
});

it('reopens a saved file with its pages, and with a lane that still lays out', async () => {
  const { button, color, tap, pageOf, status } = await atHome();
  tap('b');
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);
  fireEvent.click(button('Save'));
  expect(disk.file).not.toBeNull();

  // Undone after saving: Open brings the box back, in its slot.
  fireEvent.click(button('Undo'));
  await expect.poll(() => color(inSlot(0, 1))).toBe(LANE_FILL);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toContain('Opened stoat.json');
  await expect.poll(() => color(inSlot(0, 1))).toBe(BOX_1);
  expect(pageOf('Later')).toBe('Page 2');

  // The file names the lane's layout by its key, and the load read the key back to the function.
  tap('b');
  await expect.poll(() => color(inSlot(1, 2))).toBe(BOX_2);
  expect(color(inSlot(0, 2))).toBe(BOX_1);
});

it("hides a page's name with the page, the run of pages, or the layer, and undo brings it back", async () => {
  const { view, button, captions } = await atHome();
  expect(captions()).toEqual(['Page 1', 'Page 2']);
  for (const [name, left] of [
    [/^Show .* \(page\)$/, ['Page 2']], [/^Show .* \(page run\)$/, []], ['Show boxes layer', []],
  ] as const) {
    fireEvent.click((await view.findAllByRole('checkbox', { name }))[0]);
    await expect.poll(captions).toEqual(left);
    fireEvent.click(button('Undo'));
    await expect.poll(captions).toEqual(['Page 1', 'Page 2']);
  }
});

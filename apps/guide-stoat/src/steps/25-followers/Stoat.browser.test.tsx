import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

// The browser's own download and file picker can't be driven from a test: Save hands its file here, and Open gets it back.
const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

// Wide enough for the canvas at its full 560 by 320 beside the sidebar, so its CSS pixels are the points below.
beforeEach(async () => {
  await page.viewport(1200, 900);
});

afterEach(() => {
  cleanup();
  disk.file = null;
});

type At = { x: number; y: number };
type Box = At & { width: number; height: number };

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** A link's gray, on each channel, and how far a pixel may be from it and still count as the link's. */
const LINK_GRAY = 0x52;
const NEAR_GRAY = 24;

/** Whether the canvas painted a link within `reach` CSS pixels of a point. A slanted line's edge pixels are blends,
 *  so this looks for one pixel of the link's gray in the square, where a level line can be read at a point. */
function linkNear(canvas: HTMLCanvasElement, at: At, reach = 6): boolean {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const side = Math.round(2 * reach * dpr) + 1;
  const bytes = readCanvas(canvas, Math.round((at.x - reach) * dpr), Math.round((at.y - reach) * dpr), side, side);
  for (let i = 0; i < bytes.length; i += 4) {
    if ([bytes[i], bytes[i + 1], bytes[i + 2]].every((c) => Math.abs(c - LINK_GRAY) <= NEAR_GRAY)) return true;
  }
  return false;
}

/** Start's fill, and Work's. */
const START = '#9ecae1';
const WORK = '#a1d99b';
/** The connection handle's fill. */
const HANDLE = '#08519c';
/** A link's line. */
const LINK = '#525252';
/** The backdrop behind the first page's boxes. */
const BACKDROP = '#eef2f7';
/** Start's pose on the first page, whose corner is the world origin: at 100% these are CSS pixels too. */
const START_POSE: Box = { x: 40, y: 40, width: 120, height: 80 };
/** Work's pose on the first page: its group's corner at (210, 30), plus its own corner at (10, 10). */
const WORK_POSE: Box = { x: 220, y: 40, width: 120, height: 80 };
const centerOf = (box: Box): At => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
/** Inside a box near its top-left corner, clear of its rounded corner, its label, and the grid's lines. */
const inside = (box: Box): At => ({ x: box.x + 13, y: box.y + 13 });
/** In the strip a box uncovers when it moves 10 to the right: 5 in from its corner, inside the corner's curve. */
const leftStrip = (box: Box): At => ({ x: box.x + 5, y: box.y + 5 });
/** The right edge of Start, and the gap from there to Work, which a link between them crosses level. */
const START_RIGHT = START_POSE.x + START_POSE.width;
const GAP = WORK_POSE.x - START_RIGHT;
/** Start's handle: 20 pixels off the middle of its right edge. */
const ON_HANDLE: At = { x: START_RIGHT + 20, y: centerOf(START_POSE).y };
/** On the link while Start and Work sit level: two thirds of the way across the gap, past the handle and short of
 *  the arrowhead. */
const ON_LINK: At = { x: START_RIGHT + (2 * GAP) / 3, y: centerOf(START_POSE).y };
/** How far "Move group" moves the group down, and how far the test drags Start down. */
const DROP = 40;
/** The middle of the link once one of its boxes sits `DROP` lower. The boxes are the same size, so the link's
 *  middle is halfway between their centers. */
const ON_SLANT: At = {
  x: (centerOf(START_POSE).x + centerOf(WORK_POSE).x) / 2,
  y: centerOf(START_POSE).y + DROP / 2,
};

/** Stoat at 100%, where a world unit is a CSS pixel on the first page, with Start linked to Work, and ways to press,
 *  move, and release on the canvas and to read its pixels, the history, and the list of boxes. */
async function linked() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const color = (at: At) => colorAt(canvas, at.x, at.y);
  const slanted = () => linkNear(canvas, ON_SLANT);
  fireEvent.click(button('100%'));
  await expect.poll(() => color(inside(START_POSE))).toBe(START);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** Presses at `from` and moves in steps to `to`, the button still held. */
  const pressAndMove = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
  };
  const release = (at: At) => pointer('pointerup', at);
  /** A press and release at one point. */
  const click = (at: At) => {
    pointer('pointerdown', at);
    release(at);
  };
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  const list = within(view.getByRole('listbox', { name: 'Boxes' }));
  /** The row of the "Boxes" list for the node with this name: a row reads its node's name, then its page's. */
  const row = (name: string) => list.getByRole('option', { name: new RegExp(`^${name}`) });
  /** Whether that row is selected. */
  const selected = (name: string) => row(name).getAttribute('aria-selected') === 'true';
  const status = view.getByRole('status', { name: 'File status' });
  // A title of the menu bar is a `menuitem`, and a press opens its menu.
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  /** Picks the row that starts with `label` from the menu bar's menu titled `title`. */
  const pick = async (title: string, label: string) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    const menu = within(await view.findByRole('menu'));
    fireEvent.click(menu.getByRole('menuitem', { name: new RegExp(`^${label}`) }));
  };

  // Select Start from the list, wait for the canvas to paint its handle, a frame after the selection, and drag
  // from the handle onto Work.
  fireEvent.click(row('Start'));
  await expect.poll(() => color(ON_HANDLE)).toBe(HANDLE);
  const before = entries();
  pressAndMove(ON_HANDLE, centerOf(WORK_POSE));
  release(centerOf(WORK_POSE));
  await expect.poll(entries).toEqual([...before, 'Connect']);
  // The line runs between the boxes' facing edges, level, so this pixel is all link.
  await expect.poll(() => color(ON_LINK)).toBe(LINK);
  return { button, pick, color, slanted, pressAndMove, release, click, entries, selected, status };
}

it('redraws a link when an edit moves one of its boxes, and puts it back on undo', async () => {
  const { button, pick, color, slanted, entries } = await linked();
  expect(slanted()).toBe(false);

  // One write to the group's pose moves Work. Nothing wrote to the link, which the scene derived again.
  const before = entries();
  await pick('Arrange', 'Move group');
  await expect.poll(slanted).toBe(true);
  expect(color(ON_LINK)).toBe(BACKDROP);
  expect(entries()).toHaveLength(before.length + 1);

  fireEvent.click(button('Undo'));
  await expect.poll(() => color(ON_LINK)).toBe(LINK);
  expect(slanted()).toBe(false);
});

it('follows a box through a drag, before the drag has written anything', async () => {
  const { color, slanted, pressAndMove, release, entries } = await linked();
  const before = entries();
  const press = { x: START_POSE.x + 20, y: START_POSE.y + 20 };
  const held = { x: press.x, y: press.y + DROP };

  // The button is still down: Start is shown lower through an override, and the link reads the pose shown.
  pressAndMove(press, held);
  await expect.poll(slanted).toBe(true);
  expect(entries()).toEqual(before);

  // Letting go writes the move as one entry, and the link stays where the drag showed it.
  release(held);
  await expect.poll(() => entries().length).toBe(before.length + 1);
  await expect.poll(() => color(ON_LINK)).toBe(BACKDROP);
  expect(slanted()).toBe(true);
});

it('moves both boxes when a selected link is nudged, since the link has no place of its own to write', async () => {
  const { button, color, click, entries, selected } = await linked();
  // A click on the line selects the link in place of Start.
  click(ON_LINK);
  await expect.poll(() => selected('Start')).toBe(false);
  expect(color(leftStrip(START_POSE))).toBe(START);
  expect(color(leftStrip(WORK_POSE))).toBe(WORK);

  const before = entries();
  fireEvent.click(button('Nudge right 10'));
  // Each box has moved 10 to the right, uncovering the backdrop along its left edge.
  await expect.poll(() => color(leftStrip(START_POSE))).toBe(BACKDROP);
  await expect.poll(() => color(leftStrip(WORK_POSE))).toBe(BACKDROP);
  expect(entries()).toEqual([...before, 'Nudge']);
});

it('deletes a link with either of its boxes, in one entry that undo takes back whole', async () => {
  const { button, color, entries } = await linked();
  // Start is still selected from making the link.
  const before = entries();
  fireEvent.click(button('Delete'));
  await expect.poll(() => color(ON_LINK)).toBe(BACKDROP);
  expect(color(inside(START_POSE))).toBe(BACKDROP);
  expect(entries()).toEqual([...before, 'Delete']);

  fireEvent.click(button('Undo'));
  await expect.poll(() => color(ON_LINK)).toBe(LINK);
  expect(color(inside(START_POSE))).toBe(START);
});

it('reopens a saved file with a link that still follows its boxes', async () => {
  const { button, pick, color, slanted, status } = await linked();
  fireEvent.click(button('Save'));
  // Saving writes each of the link's functions as its registry key, and throws on a function with none.
  expect(disk.file).not.toBeNull();

  // Undone after saving: Open brings the link back.
  fireEvent.click(button('Undo'));
  await expect.poll(() => color(ON_LINK)).toBe(BACKDROP);
  fireEvent.click(button('Open'));
  await expect.poll(() => status.textContent).toContain('Opened stoat.json');
  await expect.poll(() => color(ON_LINK)).toBe(LINK);

  // The load read the keys back to the functions, so the reopened link derives from its boxes as the first did.
  await pick('Arrange', 'Move group');
  await expect.poll(slanted).toBe(true);
  expect(color(ON_LINK)).toBe(BACKDROP);
});

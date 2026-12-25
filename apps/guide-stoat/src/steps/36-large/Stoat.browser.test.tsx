import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { DEFAULT_HYSTERESIS } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { isApplePlatform } from '@weasel-js/gestures';
import { Stoat } from './Stoat';
import { FULL_FROM_PX } from './drawBox';
import {
  GROUP_BACKGROUND, LARGE, LARGE_PAGE_SIZE, LARGE_SEED, largeBoxPaint, largeBoxPose, largeGroupPose,
} from './large';

type At = { x: number; y: number };

/** The canvas's size in CSS pixels, in a page wide enough for all of it. */
const CANVAS = { width: 560, height: 320 };

/** The preferences a test here may write: the theme's two, the shell's, which a mounted Stoat writes, and the three
 *  that say how a large document is drawn. */
const LEAVES = [
  'appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab',
  'large.cull', 'large.collapse', 'large.readout',
];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Building 50,000 boxes, or redrawing over them, takes a while on a loaded runner, so a poll on either waits longer. */
const BUILT = { timeout: 30_000 };
/** What the frame's fit leaves between a page and the canvas's edge, in CSS pixels: its default. */
const FIT_PADDING = 24;
/** How much one "Zoom out" multiplies the scale by. */
const ZOOM_OUT = 1 / 1.25;

/** Every test shares the page's `localStorage`, so the records Stoat writes are removed around each one: its
 *  preferences, and the session, which is the scene, its undo stack, and any entry set aside as unreadable. */
function forgetRecords() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.session.')) localStorage.removeItem(key);
}

beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(forgetRecords);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, and a closing store writes what it still holds, so the records
  // are removed after both have.
  await pause(50);
  forgetRecords();
});

/** Box `i` of group `k` on the first page: where its middle is in the world, and its number among all the boxes.
 *  The first page sits at the world's origin. */
function boxOnFirstPage(k: number, i: number): { middle: At; n: number } {
  const group = largeGroupPose(k);
  const box = largeBoxPose(i);
  return {
    middle: { x: group.x + box.x + box.width / 2, y: group.y + box.y + box.height / 2 },
    n: k * LARGE.boxesAcross * LARGE.boxesDown + i,
  };
}

/** Where a world point is drawn while the frame has the large document's first page fitted: scaled until the tighter
 *  axis leaves the padding, about the canvas's center. */
function fitted(at: At): At {
  const scale = Math.min(
    (CANVAS.width - 2 * FIT_PADDING) / LARGE_PAGE_SIZE.width,
    (CANVAS.height - 2 * FIT_PADDING) / LARGE_PAGE_SIZE.height,
  );
  return {
    x: CANVAS.width / 2 + (at.x - LARGE_PAGE_SIZE.width / 2) * scale,
    y: CANVAS.height / 2 + (at.y - LARGE_PAGE_SIZE.height / 2) * scale,
  };
}

/** Where a world point is drawn after zooming from 100% about the canvas's center to `scale`. At 100% a world unit is
 *  a CSS pixel, so the center is the one point that stays put. */
function zoomedFromHome(at: At, scale: number): At {
  return {
    x: CANVAS.width / 2 + (at.x - CANVAS.width / 2) * scale,
    y: CANVAS.height / 2 + (at.y - CANVAS.height / 2) * scale,
  };
}

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Stoat with the large document open from the File menu: the frame fits its first page as it opens. */
async function withLargeDocument() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  canvas.scrollIntoView({ block: 'center' });
  const button = (name: string) => view.getByRole('button', { name }) as HTMLButtonElement;
  const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
  /** Presses a title of the menu bar, and answers the menu it opens. */
  const pull = async (title: string) => {
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: title }));
    return within(await view.findByRole('menu'));
  };
  const noMenu = () => expect.poll(() => view.queryByRole('menu'), BUILT).toBeNull();
  /** Clicks a row of a menu, and waits for the menu to close. */
  const choose = async (title: string, row: RegExp, role: 'menuitem' | 'menuitemcheckbox' = 'menuitem') => {
    fireEvent.click((await pull(title)).getByRole(role, { name: row }));
    await noMenu();
  };
  const status = () => view.getByLabelText('File status').textContent;
  /** A press and release on the canvas at a CSS-pixel point, with `chord` held. */
  const click = (at: At, chord: Partial<PointerEventInit>) => {
    const rect = canvas.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...chord,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
      }));
    }
  };
  /** The readout's two counts: nodes the last frame painted, and nodes in the document. Null before a frame. */
  const readout = () => {
    const text = view.queryByRole('status', { name: 'Frame readout' })?.textContent ?? '';
    const found = /Painted ([\d,]+) of ([\d,]+) nodes/.exec(text);
    const count = (digits: string) => Number(digits.replace(/,/g, ''));
    return found ? { painted: count(found[1]!), total: count(found[2]!) } : null;
  };
  // A load replaces the document whole, and the frame fits its first page.
  await choose('File', /^Open large document/);
  await expect.poll(status, BUILT).toBe('Opened 50,000 boxes');
  /** Puts a new document back, so the session Stoat saves as it unmounts is a small one. */
  const putBack = async () => {
    await choose('File', /^New/);
    await expect.poll(status).toBe('New document');
  };
  return { view, canvas, button, choose, click, readout, putBack };
}

it('draws a collapsed group as its box, a box as itself at 100%, and a box a few pixels across as a block', async () => {
  const { canvas, button, putBack } = await withLargeDocument();
  const color = (at: At) => colorAt(canvas, at);
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  // A box in the middle of the first group, and its own paint.
  const { middle, n } = boxOnFirstPage(0, 45);
  const paint = largeBoxPaint(LARGE_SEED, n);

  // Fitted, a group is under 96 device pixels across, so it is drawn as one rect in its panel's color, and its boxes
  // are not drawn: the box's middle shows the group's color.
  await expect.poll(() => color(fitted(middle)), BUILT).toBe(GROUP_BACKGROUND);

  // At 100% the group opens and the box is drawn whole: its middle is its fill.
  fireEvent.click(button('100%'));
  await expect.poll(() => color(middle)).toBe(paint.fill);

  // Zoomed out until the box is too small for its full drawing, past the margin a rung keeps on the way down. It is
  // drawn as a block in its fill, as its full drawing nearly is. Its group, far wider, stays open.
  let scale = 1;
  while (LARGE.box.width * scale * dpr >= FULL_FROM_PX * DEFAULT_HYSTERESIS.down) {
    fireEvent.click(button('Zoom out'));
    scale *= ZOOM_OUT;
  }
  await expect.poll(() => color(zoomedFromHome(middle, scale))).toBe(paint.fill);
  await putBack();
});

it('paints only the nodes in view, counted by the debug sink, and picks the box under a press', async () => {
  const { view, button, choose, click, readout, putBack } = await withLargeDocument();
  fireEvent.click(button('100%'));
  // The readout is a preference, reached from the View menu. Turning it on gives the main canvas a debug sink.
  await choose('View', /^Count what each frame paints/, 'menuitemcheckbox');
  await expect.poll(() => readout()?.total).toBeGreaterThan(50_000);
  // At 100% the view shows a corner of the first page: two groups' worth of boxes, out of 50,000.
  await expect.poll(() => readout()?.painted ?? Infinity).toBeLessThan(1_000);
  expect(readout()!.painted).toBeGreaterThan(0);

  // Mod+Alt and a press select the node under the point itself, past its group: a box, which the inspector shows in
  // its group's frame.
  const { middle } = boxOnFirstPage(0, 56);
  const own = largeBoxPose(56);
  click(middle, { ...(isApplePlatform() ? { metaKey: true } : { ctrlKey: true }), altKey: true });
  const inspector = within(view.getByRole('tabpanel', { name: 'Inspector' }));
  const field = async (name: string) => (await inspector.findByLabelText(name) as HTMLInputElement).value;
  await expect.poll(() => field('X')).toBe(String(own.x));
  expect(await field('Y')).toBe(String(own.y));
  await putBack();
});

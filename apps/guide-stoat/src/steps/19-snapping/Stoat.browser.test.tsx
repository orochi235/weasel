import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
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

/** Start's fill. */
const START = '#9ecae1';
/** The backdrop behind the boxes. */
const BACKDROP = '#eef2f7';
/** The connection handle's fill. */
const HANDLE = '#08519c';
/** Inside Start's opening place, near its top-left corner. */
const START_CORNER = { x: 60, y: 50 };
/** Start's handle: 20 pixels off the middle of its right edge, which is at (160, 80). */
const ON_HANDLE = { x: 180, y: 80 };

/** Stoat at 100%, where a world unit is a CSS pixel, with ways to press, move, and drag on the canvas, turn
 *  snapping off and on, and read the history and the canvas's pixels. */
async function atHome() {
  // Wide enough for the whole 560 by 320 canvas beside the sidebar, so canvas points are the ones below.
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, START_CORNER.x, START_CORNER.y)).toBe(START);
  const rect = canvas.getBoundingClientRect();
  const pointer = (type: string, at: At) => canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
  /** Presses at `from` and moves in steps to `to`, the button still held. */
  const pressAndMove = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
  };
  const release = (at: At) => pointer('pointerup', at);
  /** Presses at `from`, moves in steps to `to`, and lets go. */
  const drag = (from: At, to: At) => {
    pressAndMove(from, to);
    release(to);
  };
  const snapBox = view.getByRole('checkbox', { name: 'Snap' });
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  /** Selects Start from the list, then waits for the canvas to paint its handle, a frame after the selection. */
  const selectStart = async () => {
    fireEvent.click(within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name: 'Start' }));
    await expect.poll(() => colorAt(canvas, ON_HANDLE.x, ON_HANDLE.y)).toBe(HANDLE);
  };
  const color = (x: number, y: number) => colorAt(canvas, x, y);
  return { snapBox, drag, pressAndMove, release, entries, selectStart, color };
}

it('snaps a dragged box onto the grid, and leaves it where it is let go with snapping off', async () => {
  const { snapBox, drag, color } = await atHome();
  // 27 to the right puts Start's drawn left edge, stroke included, at 66; the grid pulls it back to 60.
  drag({ x: 60, y: 50 }, { x: 87, y: 50 });
  await expect.poll(() => color(63, 60)).toBe(START);
  expect(color(184, 60)).toBe(BACKDROP);

  // With snapping off, 17 more puts the drawn edge at 77, between the grid's lines at 60 and 80.
  fireEvent.click(snapBox);
  drag({ x: 100, y: 50 }, { x: 117, y: 50 });
  await expect.poll(() => color(81, 60)).toBe(START);
});

it("lines a box up with a sibling's edge ahead of the grid", async () => {
  const { drag, color } = await atHome();
  // 7 up puts Start's drawn top at 32, about 2 from the group's top, a target; its drawn bottom, at 114, is 6
  // from the grid's line at 120, a fallback. The target wins, so Start's top meets the group's at 30. The pixel read
  // is clear of the handles at its top corners and the middle of its top edge.
  drag({ x: 100, y: 50 }, { x: 100, y: 43 });
  await expect.poll(() => color(70, 33)).toBe(START);
});

it('places a guide off the top ruler as one undo step, and a dragged box snaps to it', async () => {
  const { snapBox, drag, entries, color } = await atHome();
  // Off, the guide lands where it is let go, at y 150, which is no grid line.
  fireEvent.click(snapBox);
  const before = entries();
  drag({ x: 300, y: 10 }, { x: 300, y: 150 });
  await expect.poll(entries).toEqual([...before, 'Add Guide']);

  // On again: 33 down puts Start's drawn bottom at 154, 4 from the guide, and the guide holds it at 150.
  fireEvent.click(snapBox);
  drag({ x: 100, y: 60 }, { x: 100, y: 93 });
  await expect.poll(() => color(70, 74)).toBe(START);
  expect(color(70, 152)).toBe(BACKDROP);
});

it("snaps the end of a connection onto a box center, from Stoat's own source", async () => {
  const { pressAndMove, release, entries, selectStart, color } = await atHome();
  await selectStart();
  const before = entries();
  // Held at (290, 95), 18 pixels from Work's center at (280, 80), the line's end sits on the center, so the
  // connector runs level at y 80. Unsnapped, it would cross x 200 near y 88.
  pressAndMove(ON_HANDLE, { x: 290, y: 95 });
  const row = () => Array.from({ length: 16 }, (_, i) => color(190 + i, 80));
  await expect.poll(() => row().some((c) => c !== BACKDROP)).toBe(true);
  release({ x: 290, y: 95 });
  await expect.poll(entries).toEqual([...before, 'Connect']);
});

import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { placedPagesOf } from '@weasel-js/core';
import { viewWorldToScreen, type View } from '@weasel-js/geom';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { createFirstScene } from '../36-large/document';
import { minimapRectIn, minimapViewFor } from './minimap';
import { PANE_HEIGHT } from './Pane';
import { LEFT_START, RIGHT_START, Views } from './Views';
import { expectPanesFit } from './testing/narrowFrame';
import { expectSeamFollows } from './testing/seamDirection';

type At = { x: number; y: number };

/** Three fills of Stoat's first document, and a point in the world inside each box, clear of its label. */
const START = '#9ecae1';
const WORK = '#a1d99b';
const IN_START = { x: 55, y: 55 };
const IN_WORK = { x: 235, y: 55 };
/** Between Work and Done, on the backdrop: inside Work once it has moved 30 units to the right. */
const PAST_WORK = { x: 345, y: 55 };

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The canvas pixel under a point given in CSS pixels from the canvas's corner, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function pointer(canvas: HTMLCanvasElement, type: string, at: At) {
  const rect = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
}

/** Presses at `from`, moves in steps to `to`, and lets go. */
function drag(canvas: HTMLCanvasElement, from: At, to: At) {
  pointer(canvas, 'pointerdown', from);
  for (let i = 1; i <= 10; i++) {
    pointer(canvas, 'pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
  }
  pointer(canvas, 'pointerup', to);
}

/** The example, with both views painted: each canvas found inside its own region. */
async function mount() {
  const app = render(<Views />);
  const canvasIn = (box: HTMLElement) => box.querySelector('canvas')!;
  const left = canvasIn(app.getByRole('region', { name: 'Left view' }));
  const right = canvasIn(app.getByRole('region', { name: 'Right view' }));
  await expect.poll(() => colorAt(left, viewWorldToScreen(LEFT_START, IN_START))).toBe(START);
  await expect.poll(() => colorAt(right, viewWorldToScreen(RIGHT_START, IN_WORK))).toBe(WORK);
  return { left, right };
}

it('shows an edit made in one view in the other', async () => {
  const { left, right } = await mount();
  const past = viewWorldToScreen(RIGHT_START, PAST_WORK);
  expect(colorAt(right, past)).not.toBe(WORK);

  // A drag in the left view moves Work, or the group it is in, 30 units to the right.
  const from = viewWorldToScreen(LEFT_START, IN_WORK);
  drag(left, from, { x: from.x + 30, y: from.y });
  await expect.poll(() => colorAt(right, past)).toBe(WORK);
});

it('pans one view and leaves the other as it was', async () => {
  const { left, right } = await mount();
  // Work, the backdrop, the lane, and Done, as the right view draws them.
  const probes = [IN_WORK, PAST_WORK, { x: 250, y: 200 }, { x: 450, y: 100 }]
    .map((at) => viewWorldToScreen(RIGHT_START, at));
  const before = probes.map((at) => colorAt(right, at));

  // A turn of the wheel pans the view under the pointer: the left one, 120 pixels down the page.
  const rect = left.getBoundingClientRect();
  left.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true, cancelable: true, deltaX: 0, deltaY: 120,
    clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
  }));
  await expect.poll(() => colorAt(left, viewWorldToScreen(LEFT_START, IN_START))).not.toBe(START);
  expect(probes.map((at) => colorAt(right, at))).toEqual(before);
});

it('moves the right view when its outline is dragged in the minimap', async () => {
  const { left, right } = await mount();
  const corner = minimapRectIn({ width: left.getBoundingClientRect().width, height: PANE_HEIGHT });
  const fit = minimapViewFor(placedPagesOf(createFirstScene()), corner);
  /** A world point, where the left view's minimap draws it. */
  const inMinimap = (world: At): At => {
    const p = viewWorldToScreen(fit, world);
    return { x: corner.x + p.x, y: corner.y + p.y };
  };
  // The minimap mounts once both views have.
  await expect.poll(() => colorAt(left, inMinimap(IN_START))).toBe(START);

  // Inside the right view's outline and clear of the left's, which ends at x = 380.
  const grab = inMinimap({ x: 450, y: 150 });
  const dx = -13;
  // The outline moves with the pointer, so the view moves by the drag over the minimap's scale.
  const moved: View = { ...RIGHT_START, x: RIGHT_START.x + dx / fit.scale.x };
  const spot = viewWorldToScreen(moved, { x: 150, y: 55 });
  expect(colorAt(right, spot)).toBe(WORK);
  drag(left, grab, { x: grab.x + dx, y: grab.y });
  await expect.poll(() => colorAt(right, spot)).toBe(START);
  // The left view, whose canvas took the drag, stays where it was.
  expect(colorAt(left, viewWorldToScreen(LEFT_START, IN_START))).toBe(START);
});

it('keeps both views inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Views />, 'Resize views');
});

it('moves the seam the way the pointer and the arrows go, in either direction', async () => {
  await expectSeamFollows(<Views />, 'Resize views');
});

it('keeps the minimap inside the left canvas in a narrow frame, wherever the seam goes', async () => {
  const app = render(<div style={{ width: 375, height: 640 }}><Views /></div>);
  const left = app.getByRole('region', { name: 'Left view' }).querySelector('canvas')!;
  const handle = app.getByRole('separator', { name: 'Resize views' });
  for (const key of ['End', 'Home']) {
    fireEvent.keyDown(handle, { key });
    await expect.poll(() => {
      const { width, height } = left.getBoundingClientRect();
      const rect = minimapRectIn({ width, height });
      return rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height
        && rect.width > 0 && rect.height > 0;
    }).toBe(true);
  }
});

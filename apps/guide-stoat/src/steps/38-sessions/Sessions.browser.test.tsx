import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { viewWorldToScreen, type View } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { START_VIEWS } from './documents';
import { PANES_KEY, readPanes } from './saved';
import { Sessions } from './Sessions';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

type At = { x: number; y: number };

/** Two fills of Stoat's first document, and a point in the world inside each box, clear of its label. */
const START = '#9ecae1';
const WORK = '#a1d99b';
const IN_START = { x: 55, y: 55 };
const IN_WORK = { x: 235, y: 55 };
/** Between Work and Done: inside Work once it has moved 30 units to the right. */
const PAST_WORK = { x: 345, y: 55 };

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Every test shares the page's `localStorage`, so what the example keeps there is removed around each one. */
function forgetPanes() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.sessions.38.')) localStorage.removeItem(key);
}

beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(forgetPanes);
afterEach(async () => {
  cleanup();
  // An unmounting example saves its panes at once, so the entry is removed after it has landed.
  await pause(50);
  forgetPanes();
});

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

function click(canvas: HTMLCanvasElement, at: At) {
  pointer(canvas, 'pointerdown', at);
  pointer(canvas, 'pointerup', at);
}

/** Presses at `at`, moves in steps 30 pixels to the right, and lets go. */
function dragRight(canvas: HTMLCanvasElement, at: At) {
  pointer(canvas, 'pointerdown', at);
  for (let i = 1; i <= 10; i++) pointer(canvas, 'pointermove', { x: at.x + 3 * i, y: at.y });
  pointer(canvas, 'pointerup', { x: at.x + 30, y: at.y });
}

/** The example, with a way to show a tab, find a pane of the tab showing, and pick a row of its history. */
function mount() {
  const app = render(<Sessions />);
  const showTab = (name: string) => fireEvent.click(app.getByRole('tab', { name }));
  /** A pane of the tab showing, found afresh: its canvas, and what its session has selected. */
  const pane = (name: string) => {
    const region = app.getByRole('region', { name: `${name} view` });
    return {
      canvas: region.querySelector('canvas')!,
      selected: () => within(region).getByRole('status', { name: `${name} selection` }).textContent,
    };
  };
  const jumpTo = (row: string) =>
    fireEvent.click(within(app.getByRole('listbox', { name: 'History' })).getByRole('option', { name: row }));
  return { showTab, pane, jumpTo };
}

/** Waits for a pane to paint Start where its view puts it. */
async function painted(canvas: HTMLCanvasElement, view: View) {
  await expect.poll(() => colorAt(canvas, viewWorldToScreen(view, IN_START))).toBe(START);
}

it('selects apart in two sessions on one document, and shows an edit in both', async () => {
  const { pane } = mount();
  const left = pane('Left');
  const right = pane('Right');
  await painted(left.canvas, START_VIEWS.left);
  await painted(right.canvas, START_VIEWS.right);

  // A click on Start in the right pane selects it in the right session only.
  click(right.canvas, viewWorldToScreen(START_VIEWS.right, IN_START));
  await expect.poll(right.selected).toBe('Selected: start');
  expect(left.selected()).toBe('Selected: nothing');

  // A drag in the left pane moves Work, or the group it is in, and the right pane draws the document as it now is.
  const past = viewWorldToScreen(START_VIEWS.right, PAST_WORK);
  expect(colorAt(right.canvas, past)).not.toBe(WORK);
  dragRight(left.canvas, viewWorldToScreen(START_VIEWS.left, IN_WORK));
  await expect.poll(() => colorAt(right.canvas, past)).toBe(WORK);
  // The press selected in the left session, and left the right session's selection as it was.
  await expect.poll(left.selected).not.toBe('Selected: nothing');
  expect(left.selected()).not.toContain('start');
  expect(right.selected()).toBe('Selected: start');
});

it('keeps a history for each document, so an undo in one tab leaves the other as it was', async () => {
  const { showTab, pane, jumpTo } = mount();
  showTab('Second');
  const pastSecond = viewWorldToScreen(START_VIEWS.second, PAST_WORK);
  await painted(pane('Second').canvas, START_VIEWS.second);
  dragRight(pane('Second').canvas, viewWorldToScreen(START_VIEWS.second, IN_WORK));
  await expect.poll(() => colorAt(pane('Second').canvas, pastSecond)).toBe(WORK);

  // The first document never had that move. Make one there too, then undo back to its start.
  showTab('First');
  const pastLeft = viewWorldToScreen(START_VIEWS.left, PAST_WORK);
  await painted(pane('Left').canvas, START_VIEWS.left);
  expect(colorAt(pane('Left').canvas, pastLeft)).not.toBe(WORK);
  dragRight(pane('Left').canvas, viewWorldToScreen(START_VIEWS.left, IN_WORK));
  await expect.poll(() => colorAt(pane('Left').canvas, pastLeft)).toBe(WORK);
  jumpTo('Earliest retained state');
  await expect.poll(() => colorAt(pane('Left').canvas, pastLeft)).not.toBe(WORK);

  // The second document still holds its move.
  showTab('Second');
  await expect.poll(() => colorAt(pane('Second').canvas, pastSecond)).toBe(WORK);
});

it("keeps each pane's view and selection apart from the document, and puts them back on the next visit", async () => {
  const first = mount();
  const right = first.pane('Right');
  await painted(right.canvas, START_VIEWS.right);
  click(right.canvas, viewWorldToScreen(START_VIEWS.right, IN_START));
  await expect.poll(right.selected).toBe('Selected: start');

  // Six points across the right canvas, read before and after a turn of the wheel pans it down the page.
  const box = right.canvas.getBoundingClientRect();
  const probes = [0.2, 0.5, 0.8].flatMap((fx) => [0.3, 0.7].map((fy) => ({ x: box.width * fx, y: box.height * fy })));
  const colors = (canvas: HTMLCanvasElement) => probes.map((at) => colorAt(canvas, at));
  const opened = colors(right.canvas);
  right.canvas.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true, cancelable: true, deltaX: 0, deltaY: 120,
    clientX: box.left + box.width / 2, clientY: box.top + box.height / 2,
  }));
  await expect.poll(() => colors(right.canvas)).not.toEqual(opened);
  await pause(100);
  const panned = colors(right.canvas);

  // Unmounting saves the panes under their own key. The next visit opens each pane where it was left.
  cleanup();
  await expect.poll(() => localStorage.getItem(PANES_KEY)).not.toBeNull();
  const next = mount();
  expect(next.pane('Right').selected()).toBe('Selected: start');
  expect(next.pane('Left').selected()).toBe('Selected: nothing');
  await expect.poll(() => colors(next.pane('Right').canvas)).toEqual(panned);
});

it('keeps a selection made after the page was first hidden', async () => {
  const { pane } = mount();
  const right = pane('Right');
  await painted(right.canvas, START_VIEWS.right);
  // The first hide saves the panes and leaves nothing pending.
  window.dispatchEvent(new PageTransitionEvent('pagehide'));
  await expect.poll(() => localStorage.getItem(PANES_KEY)).not.toBeNull();

  // A click that leaves the view alone changes only the right session's selection.
  click(right.canvas, viewWorldToScreen(START_VIEWS.right, IN_START));
  await expect.poll(right.selected).toBe('Selected: start');
  window.dispatchEvent(new PageTransitionEvent('pagehide'));
  await expect.poll(() => readPanes().right.selection).toEqual(['start']);
});

it('keeps both panes inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Sessions />, 'Resize panes');
});

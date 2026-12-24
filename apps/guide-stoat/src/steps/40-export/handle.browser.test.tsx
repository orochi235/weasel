import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { DEFAULT_HYSTERESIS, pagesBounds, placedPagesOf } from '@weasel-js/core';
import { isApplePlatform } from '@weasel-js/gestures';
import { createFirstScene } from './document';
import { CANVAS, Stoat } from './Stoat';

type At = { x: number; y: number };

/** Stoat keeps its preferences and its session in the page's `localStorage`, which every test here shares. */
function forgetRecords() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(async () => {
  await page.viewport(1200, 900);
  forgetRecords();
});
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, so the records are removed after it has.
  await new Promise((done) => setTimeout(done, 50));
  forgetRecords();
});

/** Work's middle and the middle of its right edge, in the world, and its group's width. */
const WORK = { x: 280, y: 80 };
const WORK_EDGE = { x: 340, y: 80 };
const GROUP_WIDTH = 320;
/** The width in device pixels a group collapses under, and how far off the edge a handle stands. */
const COLLAPSE_PX = 96;
const STANDOFF = 20;

it("offers a selected box's connection handle only while its group is open", async () => {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const click = (at: At, chord: Partial<PointerEventInit> = {}) => {
    const rect = canvas.getBoundingClientRect();
    for (const type of ['pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...chord,
        button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
      }));
    }
  };
  /** Selects the node under the point itself, past its group. */
  const pick = (at: At) => click(at, { ...(isApplePlatform() ? { metaKey: true } : { ctrlKey: true }), altKey: true });
  const inspector = within(view.getByRole('tabpanel', { name: 'Inspector' }));
  const shownX = () => (inspector.queryByLabelText('X') as HTMLInputElement | null)?.value;
  /** Where Work's handle is with the view at `scale` about the world point `center`. */
  const handleAt = (scale: number, center: At) => ({
    x: CANVAS.width / 2 + (WORK_EDGE.x - center.x) * scale + STANDOFF,
    y: CANVAS.height / 2 + (WORK_EDGE.y - center.y) * scale,
  });
  const home = { x: CANVAS.width / 2, y: CANVAS.height / 2 };
  // Zoomed out past what the view may pan over, it sits on the middle of the pages.
  const run = pagesBounds(placedPagesOf(createFirstScene()))!;
  const middle = { x: run.x + run.width / 2, y: run.y + run.height / 2 };
  const settle = () => new Promise((done) => setTimeout(done, 100));

  // Work is at 10 in its group's frame, and the group at 210 on its page. Open, the group shows between its boxes, so a
  // press there that keeps Work selected landed on the handle.
  fireEvent.click(button('100%'));
  await settle();
  pick(WORK);
  await expect.poll(shownX).toBe('10');
  click(handleAt(1, home));
  await settle();
  expect(shownX()).toBe('10');

  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  let scale = 1;
  while (GROUP_WIDTH * scale * dpr >= COLLAPSE_PX * DEFAULT_HYSTERESIS.down) {
    fireEvent.click(button('Zoom out'));
    scale /= 1.25;
  }
  await settle();
  click(handleAt(scale, middle));
  await expect.poll(shownX).toBe('210');

  fireEvent.click(button('100%'));
  await settle();
  pick(WORK);
  await expect.poll(shownX).toBe('10');
  click(handleAt(1, home));
  await settle();
  expect(shownX()).toBe('10');
});

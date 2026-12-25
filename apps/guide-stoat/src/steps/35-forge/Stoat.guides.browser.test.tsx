import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

type At = { x: number; y: number };

const START = '#9ecae1';
/** At 100% the first page's units are the canvas's CSS pixels: a point of Start's fill, clear of its label. */
const ON_START: At = { x: 53, y: 53 };
/** Where the guide is let go: no grid line, and on no box's edge. */
const GUIDE_Y = 150;

function forget() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}
beforeEach(async () => {
  await page.viewport(1200, 900);
  forget();
});
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once.
  await new Promise((done) => setTimeout(done, 50));
  forget();
});

/** Stoat at 100% with a guide across the page at `GUIDE_Y`, its rulers hidden again. */
async function withHiddenRulers() {
  localStorage.setItem('stoat.prefs.rulers.visible', JSON.stringify({ $at: 0, value: true }));
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const colorAt = ({ x, y }: At) => {
    const dpr = canvas.width / canvas.getBoundingClientRect().width;
    const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  };
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(ON_START)).toBe(START);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    }
    pointer('pointerup', to);
  };
  /** Turns a row of the View menu over. */
  const toggle = async (name: string) => {
    const bar = within(view.getByRole('menubar', { name: 'Menu bar' }));
    fireEvent.pointerDown(bar.getByRole('menuitem', { name: 'View' }));
    fireEvent.click(within(await view.findByRole('menu')).getByRole('menuitemcheckbox', { name }));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(view.queryByRole('menu')).toBeNull());
  };
  /** Whether the guide is drawn: a pixel of its row, on bare paper between the boxes, against the paper above it. */
  const guideShown = () => [-1, 0, 1].some((by) => colorAt({ x: 190, y: GUIDE_Y + by }) !== colorAt({ x: 190, y: GUIDE_Y - 5 }));
  const rulersShown = () => view.container.querySelector('.stoat-stage [data-unit]') !== null;

  await expect.poll(rulersShown).toBe(true);
  await toggle('Snap');
  expect(guideShown()).toBe(false);
  drag({ x: 300, y: 8 }, { x: 300, y: GUIDE_Y });
  await expect.poll(guideShown).toBe(true);
  await toggle('Show rulers');
  await expect.poll(rulersShown).toBe(false);
  return { drag, colorAt, toggle, guideShown };
}

it('keeps a guide drawn and snapped to once the rulers are hidden, and lets a drag past it with Snap off', async () => {
  const { drag, colorAt, toggle, guideShown } = await withHiddenRulers();
  await new Promise((done) => setTimeout(done, 100));
  expect(guideShown()).toBe(true);

  // 33 down puts Start's drawn bottom at 154, 4 past the guide, and the guide holds it at 150.
  await toggle('Snap');
  drag(ON_START, { x: 53, y: 86 });
  await expect.poll(() => colorAt({ x: 60, y: 146 })).toBe(START);
  expect(colorAt({ x: 60, y: 152 })).not.toBe(START);

  // With Snap off the same 4 past it stay.
  await toggle('Snap');
  drag({ x: 53, y: 90 }, { x: 53, y: 94 });
  await expect.poll(() => colorAt({ x: 60, y: 152 })).toBe(START);
});

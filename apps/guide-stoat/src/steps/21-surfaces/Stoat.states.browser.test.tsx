import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type At = { x: number; y: number };
type Mods = { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean };

const START = '#9ecae1';
const BACKDROP = '#eef2f7';
/** The middle of Start's connection handle at 100%: 20 pixels off its right edge. */
const ON_HANDLE = { x: 180, y: 80 };

function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function pointer(on: HTMLCanvasElement, type: string, at: At, mods: Mods = {}) {
  const rect = on.getBoundingClientRect();
  on.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
  }));
}

/** Stoat at 100% with Start selected, once its canvas has painted Start's connection handle. */
async function withStart() {
  await page.viewport(1280, 800);
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 60, 50)).toBe(START);
  fireEvent.click(within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name: 'Start' }));
  await expect.poll(() => colorAt(canvas, ON_HANDLE.x, ON_HANDLE.y)).toBe('#08519c');
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  return { view, canvas, overview, entries };
}

it('takes a click on a connection handle whatever modifiers are held, and links nothing', async () => {
  const warn = vi.spyOn(console, 'warn');
  const { view, canvas, entries } = await withStart();
  const before = entries();
  const log = view.getByRole('list', { name: 'Dispatches' });
  for (const [mods, name] of [[{ shiftKey: true }, 'shift'], [{ ctrlKey: true }, 'ctrl'], [{ altKey: true }, 'alt']] as const) {
    pointer(canvas, 'pointerdown', ON_HANDLE, mods);
    pointer(canvas, 'pointerup', ON_HANDLE, mods);
    await expect.poll(() => log.textContent).toContain(`click +${name} ran stoat.connect.grab`);
  }
  expect(entries()).toEqual(before);
  expect(warn.mock.calls.filter(([said]) => String(said).includes('exclusive claim'))).toEqual([]);
});

it('holds a box resized on the overview to the 60 by 40 minimum', async () => {
  const { canvas, overview, entries } = await withStart();
  // Start's top-left corner on the overview, which shows the page whole and centered. Zooming about it leaves it there.
  const fit = Math.min((240 - 32) / 600, (130 - 32) / 300);
  const corner = { x: 120 + (40 - 300) * fit, y: 65 + (40 - 150) * fit };
  /** Start's width there, read along a row clear of its label, its rounded corners, and its handles. */
  const widthNow = () => {
    let x = Math.ceil(corner.x) + 20;
    while (x < 238 && colorAt(overview, x, corner.y + 9) === START) x++;
    return x - corner.x;
  };
  for (let i = 0; i < 40 && widthNow() < 90; i++) {
    const rect = overview.getBoundingClientRect();
    overview.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, ctrlKey: true, deltaY: -60, clientX: rect.left + corner.x, clientY: rect.top + corner.y,
    }));
    await new Promise((done) => setTimeout(done, 50));
  }
  const width = widthNow();
  expect(width).toBeGreaterThanOrEqual(90);
  const before = entries();
  const from = { x: corner.x + width, y: corner.y + (width * 80) / 120 };
  const to = { x: corner.x + width / 8, y: corner.y + width / 12 };
  // Ctrl suspends snapping, so the minimum alone decides the size.
  const mods = { ctrlKey: true };
  pointer(overview, 'pointerdown', from, mods);
  for (let i = 1; i <= 10; i++) {
    pointer(overview, 'pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, mods);
  }
  pointer(overview, 'pointerup', to, mods);
  await expect.poll(() => entries().length).toBe(before.length + 1);
  // On the main canvas Start now reaches from 40 to 100 across, and from 40 to 80 down.
  await expect.poll(() => colorAt(canvas, 110, 50)).toBe(BACKDROP);
  expect(colorAt(canvas, 90, 60)).toBe(START);
});

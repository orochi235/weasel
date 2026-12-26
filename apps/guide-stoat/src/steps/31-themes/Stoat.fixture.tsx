import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect } from 'vitest';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { HANDLE_FILL } from './handle';
import { Stoat } from './Stoat';

export type At = { x: number; y: number };
export type Mods = { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean };

export const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const START = '#9ecae1';
/** At 100% the first page's units are the canvas's CSS pixels: a point of Start's fill, clear of its label. */
const ON_START: At = { x: 53, y: 53 };
/** A point of Work's fill, clear of its label. */
const ON_WORK: At = { x: 233, y: 53 };

/** Stoat keeps its preferences in the page's `localStorage`, which every test shares. */
function forget() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
}

/** Gives each test of the calling file a wide page and no stored preferences. The page is `vitest/browser`'s. */
export function eachOnCleanPage(page: { viewport(width: number, height: number): Promise<void> }) {
  beforeEach(async () => {
    await page.viewport(1200, 900);
    forget();
  });
  afterEach(async () => {
    cleanup();
    // A store closing writes what it still holds, so its records are removed after it has.
    await pause(50);
    forget();
  });
}

/** A CSS color as `#rrggbb`, the form `colorAt` answers: drawn on a 2D canvas and read back, so any color syntax the
 *  browser takes comes out the same way. */
export function hexOf(color: string): string {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Whether two `#rrggbb` colors are the same within a step of rounding on each channel. */
const near = (a: string, b: string) => [1, 3, 5].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= 2);

/** The color a canvas painted at a CSS-pixel point, as `#rrggbb`. */
export function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The connection handle's fill as the canvas paints it: its role's token, resolved at the canvas, else the role's
 *  fallback. It follows the theme, so it holds in either mode. */
function handleFill(canvas: HTMLCanvasElement): string {
  return hexOf(getComputedStyle(canvas).getPropertyValue(HANDLE_FILL.token).trim() || HANDLE_FILL.fallback);
}

/** Stoat at 100%, with ways to press on the main canvas and read the panels. */
export async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const button = (name: string | RegExp) => view.getByRole('button', { name });
  fireEvent.click(button('100%'));
  await expect.poll(() => colorAt(canvas, ON_START)).toBe(START);

  const pointer = (type: string, at: At, mods: Mods = {}) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** Presses at `from` and moves to `to`, leaving the button down. */
  const carry = (from: At, to: At, mods: Mods = {}) => {
    pointer('pointerdown', from, mods);
    for (let i = 1; i <= 10; i++) {
      pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, mods);
    }
  };
  const drag = (from: At, to: At, mods: Mods = {}) => {
    carry(from, to, mods);
    pointer('pointerup', to, mods);
  };
  const click = (at: At, mods: Mods = {}) => {
    pointer('pointerdown', at, mods);
    pointer('pointerup', at, mods);
  };
  /** Double-clicks Work, which enters the group it is in. */
  const enterGroup = async () => {
    click(ON_WORK);
    click(ON_WORK);
    await pause(100);
  };
  const tab = (name: string) => fireEvent.click(view.getByRole('tab', { name }));
  /** Selects a box by its name in the list, and waits until the canvas paints its connection handle at `handle`: the
   *  pixel there is the handle's own fill, which holds whether or not the box was selected already. */
  const showHandle = async (name: string, handle: At, fill = handleFill(canvas)) => {
    tab('Boxes');
    const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
    fireEvent.click(list.getAllByRole('option').find((row) => row.textContent?.startsWith(name))!);
    await expect.poll(() => near(colorAt(canvas, handle), fill)).toBe(true);
  };
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.queryAllByRole('option').map((option) => option.textContent);
  return { view, canvas, button, pointer, carry, drag, click, enterGroup, tab, showHandle, entries };
}

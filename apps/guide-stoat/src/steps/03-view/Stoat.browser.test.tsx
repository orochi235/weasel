import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { HOME_VIEW, fitViewToPage } from '@weasel-js/core';
import { viewWorldToScreen } from '@weasel-js/geom';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';
import { CANVAS, PAGE } from './page';

afterEach(cleanup);

/** The color the canvas painted at a CSS-pixel point, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, x: number, y: number): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(x * dpr), Math.round(y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

it('opens fitted to the page, and the buttons move the view', async () => {
  const { container, getByRole } = render(<Stoat />);
  const canvas = container.querySelector('canvas')!;
  const white = '#ffffff';

  // Fitted: the page fills the middle, and the corner is workspace.
  await expect.poll(() => colorAt(canvas, 280, 200)).toBe(white);
  expect(colorAt(canvas, 4, 4)).not.toBe(white);

  // Zoomed in about the center, the page covers the corner.
  fireEvent.click(getByRole('button', { name: 'Zoom in' }));
  await expect.poll(() => colorAt(canvas, 4, 4)).toBe(white);

  // At 100%, one world unit is one pixel again: the first box is where Chapter 2 drew it, and below the page is workspace.
  fireEvent.click(getByRole('button', { name: '100%' }));
  await expect.poll(() => colorAt(canvas, 150, 110)).toBe('#9ecae1');
  expect(colorAt(canvas, 280, 310)).not.toBe(white);

  fireEvent.click(getByRole('button', { name: 'Fit page' }));
  await expect.poll(() => colorAt(canvas, 4, 4)).not.toBe(white);
});

it('keeps the caption on the page corner as the view moves', () => {
  const { container, getByRole, getByText } = render(<Stoat />);
  const canvas = container.querySelector('canvas')!;
  const caption = getByText('Page 1');
  const offset = () => {
    const c = caption.getBoundingClientRect();
    const k = canvas.getBoundingClientRect();
    return { x: c.left - k.left, y: c.top - k.top };
  };
  const fitted = offset();
  fireEvent.click(getByRole('button', { name: '100%' }));
  const home = offset();
  // The corner moved from where the fit put it to the canvas's top-left, and the caption moved with it.
  const corner = viewWorldToScreen(fitViewToPage(PAGE, CANVAS, HOME_VIEW)!, PAGE);
  expect(fitted.x - home.x).toBeCloseTo(corner.x, 1);
  expect(fitted.y - home.y).toBeCloseTo(corner.y, 1);
});

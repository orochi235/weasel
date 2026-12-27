/** The front page in a window shorter than its column: a phone held sideways, a short desktop window. */
import '@weasel-js/theme/fonts.css';
import '../canvas-kit-demo.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { FrontPage } from './FrontPage';

beforeAll(async () => {
  await page.viewport(640, 360);
  // The faces the site ships: a machine's own system-ui can be a quarter wider, and the page's breakpoints are Inter's.
  await Promise.all([document.fonts.load('16px Inter'), document.fonts.load('16px Oswald')]);
});
afterEach(() => {
  cleanup();
  document.getElementById('root')?.remove();
});

function mount() {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  render(<FrontPage />, { container: root });
  return root.firstElementChild as HTMLElement;
}

test('a column taller than the window scrolls within the page, wordmark and last link both reachable', () => {
  const front = mount();
  expect(front.scrollHeight).toBeGreaterThan(front.clientHeight);
  expect(screen.getByRole('heading', { level: 1 }).getBoundingClientRect().top).toBeGreaterThanOrEqual(0);

  front.scrollTop = front.scrollHeight;
  expect(front.scrollTop).toBeGreaterThan(0);
  expect(screen.getAllByRole('link').at(-1)!.getBoundingClientRect().bottom).toBeLessThanOrEqual(360);

  window.scrollTo(0, 5000);
  expect(window.scrollY).toBe(0);
});

test('the version pill overlaps the wordmark by the same share at every size, and never adds a horizontal scroll', async () => {
  for (const width of [640, 160]) {
    await page.viewport(width, 360);
    const front = mount();
    const title = screen.getByRole('heading', { level: 1 });
    const size = parseFloat(getComputedStyle(title).fontSize);
    const pill = title.nextElementSibling as HTMLElement;
    const { marginTop, marginRight } = getComputedStyle(pill);
    expect(parseFloat(marginTop)).toBeCloseTo((-20 * size) / 72, 1);
    expect(parseFloat(marginRight)).toBeCloseTo((-17 * size) / 72, 1);
    expect(pill.getBoundingClientRect().right).toBeLessThanOrEqual(front.clientWidth);
    expect(front.scrollWidth).toBeLessThanOrEqual(front.clientWidth);
    cleanup();
    document.getElementById('root')?.remove();
  }
  await page.viewport(640, 360);
});

test('each link title stays on one line inside its card at narrow widths', async () => {
  for (const width of [240, 300, 320, 360, 480]) {
    await page.viewport(width, 360);
    mount();
    for (const link of screen.getAllByRole('link')) {
      const title = link.firstElementChild as HTMLElement;
      const box = link.getBoundingClientRect();
      const padRight = parseFloat(getComputedStyle(link).paddingRight);
      // The title is a flex item as wide as the card; its text is what has to fit.
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect();
      expect(text.right, `${title.textContent} at ${width}px`).toBeLessThanOrEqual(box.right - padRight + 0.5);
      expect(range.getClientRects().length, `${title.textContent} wraps at ${width}px`).toBe(1);
    }
    cleanup();
    document.getElementById('root')?.remove();
  }
  await page.viewport(640, 360);
});

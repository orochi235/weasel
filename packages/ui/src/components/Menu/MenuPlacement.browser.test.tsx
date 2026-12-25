import '@weasel-js/theme/tokens.css';
import type { MenuEntry } from '@weasel-js/menu';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { OpenPanels } from '@weasel-js/ui/testing/contextMenu';

// A panel's width and the page's scrollbars are layout, which jsdom does not do.

afterEach(() => {
  cleanup();
  document.body.style.removeProperty('height');
  document.body.style.removeProperty('width');
});

const W = 800;
const H = 600;
const items = (labels: string[]): MenuEntry[] => labels.map((label) => ({ kind: 'item', key: label, label, run: () => {} }));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

it('moves a panel near the right edge left when it grows, rather than truncating it', async () => {
  await page.viewport(W, H);
  const open = (entries: MenuEntry[]) => ({ seq: 1, entries, client: { x: W - 220, y: 20 }, source: 'pointer' as const });
  const { rerender } = render(<OpenPanels open={open(items(['Cut', 'Copy']))} close={() => {}} />);
  await frame();
  const long = 'A label long enough to need well over two hundred pixels';
  rerender(<OpenPanels open={open(items(['Cut', long]))} close={() => {}} />);
  await frame();
  await frame();
  const panel = screen.getByRole('menu').getBoundingClientRect();
  expect(panel.right).toBeLessThanOrEqual(W);
  const label = screen.getByText(long);
  expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
});

it('keeps a panel off the scrollbars of a page that scrolls both ways', async () => {
  await page.viewport(W, H);
  document.body.style.height = '3000px';
  document.body.style.width = '3000px';
  const root = document.documentElement;
  render(<OpenPanels open={{ seq: 1, entries: items(['Cut', 'Copy', 'Paste']), client: { x: W - 2, y: H - 2 }, source: 'pointer' }} close={() => {}} />);
  await frame();
  const panel = screen.getByRole('menu').getBoundingClientRect();
  expect(panel.right).toBeLessThanOrEqual(root.clientWidth);
  expect(panel.bottom).toBeLessThanOrEqual(root.clientHeight);
});

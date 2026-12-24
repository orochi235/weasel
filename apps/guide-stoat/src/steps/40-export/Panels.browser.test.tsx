import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Stoat } from './Stoat';

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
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
  await pause(50);
  forgetRecords();
});

function mount() {
  const view = render(<div style={{ height: 900 }}><Stoat /></div>);
  const sidebar = view.getByRole('complementary', { name: 'Sidebar' });
  return { view, sidebar };
}

it.each(['dragged there', 'stored by an earlier visit'])('fits the overview in the sidebar at its least width, %s', async (how) => {
  if (how !== 'dragged there') localStorage.setItem('stoat.prefs.panels.width', '200');
  // A scrollbar that takes room, whichever kind the platform draws.
  const bars = document.createElement('style');
  bars.textContent = '.stoat-side::-webkit-scrollbar { width: 15px; }';
  document.head.append(bars);
  try {
    const { view, sidebar } = mount();
    const seam = view.getByRole('separator', { name: 'Resize panels' });
    if (how === 'dragged there') fireEvent.keyDown(seam, { key: 'Home' });
    await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('240');
    expect(sidebar.clientWidth).toBeGreaterThanOrEqual(240);
    expect(sidebar.scrollWidth).toBe(sidebar.clientWidth);
  } finally {
    bars.remove();
  }
});

it("keeps a row's page in view beside a long name", async () => {
  const { view } = mount();
  fireEvent.click(view.getByRole('tab', { name: 'Boxes' }));
  const group = await view.findByText('Group (Work, Done)');
  const row = group.closest<HTMLElement>('[role="option"], [role="row"]')!;
  group.textContent = 'Group (Work, Done, and every other box there is on this page)';
  const label = within(row).getByText('Page 1').getBoundingClientRect();
  const cell = row.getBoundingClientRect();
  expect(label.width).toBeGreaterThan(0);
  expect(label.left).toBeGreaterThanOrEqual(cell.left);
  expect(label.right).toBeLessThanOrEqual(cell.right);
  expect(group.scrollWidth).toBeGreaterThan(group.clientWidth);
});

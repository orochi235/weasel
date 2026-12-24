import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { eachOnCleanPage } from './Stoat.fixture';
import { Stoat } from './Stoat';

eachOnCleanPage(page);

it.each(['dragged there', 'stored by an earlier visit'])('fits the overview in the sidebar at its least width, %s', async (how) => {
  if (how !== 'dragged there') localStorage.setItem('stoat.prefs.panels.width', '200');
  // A scrollbar that takes room, whichever kind the platform draws.
  const bars = document.createElement('style');
  bars.textContent = '.stoat-side::-webkit-scrollbar { width: 15px; }';
  document.head.append(bars);
  try {
    // Short enough that the panels outgrow it, so the scrollbar shows.
    const view = render(<div style={{ height: 500 }}><Stoat /></div>);
    const sidebar = view.getByRole('complementary', { name: 'Sidebar' });
    const seam = view.getByRole('separator', { name: 'Resize panels' });
    if (how === 'dragged there') fireEvent.keyDown(seam, { key: 'Home' });
    await expect.poll(() => seam.getAttribute('aria-valuenow')).toBe('240');
    await expect.poll(() => sidebar.scrollHeight).toBeGreaterThan(sidebar.clientHeight);
    const inner = sidebar.getBoundingClientRect().left + sidebar.clientLeft + sidebar.clientWidth;
    const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
    expect(overview.getBoundingClientRect().right).toBeLessThanOrEqual(inner);
    expect(sidebar.scrollWidth).toBe(sidebar.clientWidth);
  } finally {
    bars.remove();
  }
});

import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, eachOnCleanPage } from './Stoat.fixture';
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

it("cuts a long group's name short in the Boxes list, with its page's name still in view", async () => {
  const { view, button, tab, entries } = await atHome();
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key: 'Home' });
  tab('Boxes');
  await view.findByRole('listbox', { name: 'Boxes' });
  const rowOf = (name: string) => [...view.container.querySelectorAll('.stoat-list-row')].find((el) => el.textContent?.startsWith(name))!;
  // Start and the group beside it, grouped: a name made of every member's.
  fireEvent.click(rowOf('Start'));
  fireEvent.click(rowOf('Group (Work'), { metaKey: true, ctrlKey: true });
  fireEvent.click(button('Group'));
  await expect.poll(() => entries().at(-1)).toMatch(/^Group/);
  const row = rowOf('Group (Start');
  const [name, pageName] = [...row.children] as HTMLElement[];
  const bounds = row.closest('[role="option"]')!.getBoundingClientRect();
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(pageName.getBoundingClientRect().left);
  expect(pageName.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right);
  expect(pageName.scrollWidth).toBeLessThanOrEqual(pageName.clientWidth);
});

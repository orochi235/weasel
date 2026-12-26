import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, eachOnCleanPage, pause } from './Stoat.fixture';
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

it('moves the seam the way it is dragged or arrowed, as the direction of the layout changes', async () => {
  const app = (dir: 'ltr' | 'rtl') => <div dir={dir} style={{ height: 800 }}><Stoat /></div>;
  const view = render(app('ltr'));
  const seam = view.getByRole('separator', { name: 'Resize panels' });
  const left = () => seam.getBoundingClientRect().left;
  const pointer = (on: EventTarget, type: string, clientX: number) => fireEvent(on as Element, new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX, clientY: seam.getBoundingClientRect().top + 50,
  }));
  for (const dir of ['ltr', 'rtl'] as const) {
    view.rerender(app(dir));
    const sidebar = view.getByRole('complementary', { name: 'Sidebar' });
    const side = sidebar.getBoundingClientRect();
    expect(side.left < left()).toBe(dir === 'rtl');
    // The sidebar's border is on the edge beside the seam, not its outer one.
    const border = getComputedStyle(sidebar);
    const [inner, outer] = dir === 'rtl' ? [border.borderRightWidth, border.borderLeftWidth] : [border.borderLeftWidth, border.borderRightWidth];
    expect([parseFloat(inner) > 0, parseFloat(outer)]).toEqual([true, 0]);
    // A step of the arrows, there and back, then a drag to the right.
    const from = left();
    await pause(50);
    fireEvent.keyDown(seam, { key: 'ArrowRight' });
    await expect.poll(left).toBeCloseTo(from + 1, 1);
    fireEvent.keyDown(seam, { key: 'ArrowLeft' });
    await expect.poll(left).toBeCloseTo(from, 1);
    pointer(seam, 'pointerdown', from + 1);
    pointer(document, 'pointermove', from + 16);
    pointer(document, 'pointerup', from + 16);
    await expect.poll(left).toBeCloseTo(from + 15, 1);
  }
});

it("cuts a long page's name short in the Boxes list at half the row, with the box's name still in view", async () => {
  const { view, tab } = await atHome();
  fireEvent.keyDown(view.getByRole('separator', { name: 'Resize panels' }), { key: 'Home' });
  tab('Boxes');
  await view.findByRole('listbox', { name: 'Boxes' });
  const row = [...view.container.querySelectorAll<HTMLElement>('.stoat-list-row')].find((el) => el.textContent?.startsWith('Start'))!;
  const [name, pageName] = [...row.children] as HTMLElement[];
  pageName.textContent = 'A page name far longer than the sidebar is wide, which has to be cut short somewhere';
  const bounds = row.getBoundingClientRect();
  expect(pageName.getBoundingClientRect().width).toBeLessThanOrEqual(bounds.width / 2 + 0.5);
  expect(name.getBoundingClientRect().width).toBeGreaterThan(0);
  expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
});

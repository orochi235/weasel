import { fireEvent } from '@testing-library/react';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, eachOnCleanPage } from './Stoat.fixture';

eachOnCleanPage(page);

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

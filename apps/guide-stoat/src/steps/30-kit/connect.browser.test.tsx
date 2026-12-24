import { expect, it, vi, afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, eachOnCleanPage, type At, type Mods } from './Stoat.fixture';

eachOnCleanPage(page);
afterEach(() => { vi.restoreAllMocks(); });

const START_HANDLE: At = { x: 180, y: 80 };

it.each<[string, Mods]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }],
])('takes a %s-click on a connection handle, and links nothing', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const { view, click, showHandle, entries } = await atHome();
  await showHandle('Start', START_HANDLE);
  const before = entries();
  click(START_HANDLE, mods);
  const log = view.getByRole('list', { name: 'Dispatches' });
  await expect.poll(() => log.textContent).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

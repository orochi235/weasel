import { fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { atHome, colorAt, eachOnCleanPage, pause, type At, type Mods } from './Stoat.fixture';

eachOnCleanPage(page);
afterEach(() => { vi.restoreAllMocks(); });

const START_CENTER: At = { x: 100, y: 80 };
const START_HANDLE: At = { x: 180, y: 80 };
const WORK_CENTER: At = { x: 280, y: 80 };
const WORK_HANDLE: At = { x: 360, y: 80 };

type Home = Awaited<ReturnType<typeof atHome>>;

/** Turns snapping to other boxes' edges off, so only a center can pull the line. */
function centersOnly() {
  localStorage.setItem('stoat.prefs.snap.toBoxes', 'false');
}

/** Clicks a row's visibility checkbox or lock button in the tree. */
async function toggle({ view, tab }: Home, role: 'checkbox' | 'button', name: string) {
  tab('Paint order');
  fireEvent.click(await view.findByRole(role, { name }));
}

/** Drags from a handle to a point near `center`, and answers whether the line's end was pulled onto the center, which
 *  repaints the pixel there, then whether the release linked anything. */
async function connect(home: Home, handle: At, center: At, near: At) {
  const { canvas, carry, pointer, entries } = home;
  const before = entries().length;
  const bare = colorAt(canvas, center);
  carry(handle, near);
  await pause(200);
  const pulled = colorAt(canvas, center) !== bare;
  pointer('pointerup', near);
  await pause(100);
  return { pulled, linked: entries().length > before && entries().at(-1) === 'Connect' };
}

it.each<[string, (home: Home) => Promise<void>, boolean]>([
  ['a box in view', async () => {}, true],
  ['a hidden box', (home) => toggle(home, 'checkbox', 'Show work'), false],
  ['a box in a hidden group', (home) => toggle(home, 'checkbox', 'Show group'), false],
  ['a locked box', (home) => toggle(home, 'button', 'Lock work'), false],
])('snaps a link to the center of %s only where the release links it', async (_name, change, links) => {
  centersOnly();
  const home = await atHome();
  await change(home);
  await home.showHandle('Start', START_HANDLE);
  expect(await connect(home, START_HANDLE, WORK_CENTER, { x: 290, y: 90 })).toEqual({ pulled: links, linked: links });
});

it('offers no center outside the entered group', async () => {
  centersOnly();
  const home = await atHome();
  await home.enterGroup();
  await home.showHandle('Work', WORK_HANDLE);
  expect(await connect(home, WORK_HANDLE, START_CENTER, { x: 110, y: 90 })).toEqual({ pulled: false, linked: false });
});

it('offers no center that lies under another box, which the release links instead', async () => {
  centersOnly();
  const home = await atHome();
  fireEvent.click(home.button(/^Box/));
  // Over Work's center, with its own center out of reach of the point the link is dropped at.
  home.drag({ x: 268, y: 65 }, { x: 350, y: 125 }, { ctrlKey: true });
  await expect.poll(() => home.entries().at(-1)).toBe('Draw box');
  await home.showHandle('Start', START_HANDLE);
  expect(await connect(home, START_HANDLE, WORK_CENTER, { x: 273, y: 74 })).toEqual({ pulled: false, linked: true });
});

it.each<[string, Mods]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }],
])('takes a %s-click on a connection handle, and links nothing', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const { view, click, showHandle, entries } = await atHome();
  await showHandle('Start', START_HANDLE);
  const before = entries();
  click(START_HANDLE, mods);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.textContent).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

it('finds the connection handle up when the box it asks for is selected already', async () => {
  const { showHandle } = await atHome();
  await showHandle('Start', START_HANDLE);
  await showHandle('Start', START_HANDLE);
});

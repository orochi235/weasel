import '@weasel-js/theme/tokens.css';
import '@weasel-js/forge/shell.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { runStory } from '@weasel-js/forge/test';
import { Stoat } from './Stoat';
import * as inspectorStories from './Inspector.stories';

/** The story module as forge reads it, with the title its index gives it. */
const STORIES: Record<string, unknown> = { ...inspectorStories };
const FILE = 'Inspector.stories.tsx';
const TITLE = 'stoat/Inspector';
/** A click that adds to the selection, on either platform. */
const EXTEND = { metaKey: true, ctrlKey: true };
/** The preferences a test here may write: the theme's two, and the shell's, which a mounted Stoat writes. */
const LEAVES = ['appearance.mode', 'appearance.density', 'shell.toolbars', 'shell.tab'];
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Every test shares the page's `localStorage`, so the records Stoat writes are removed around each one: its
 *  preferences, and the session, which is the scene, its undo stack, and any entry set aside as unreadable. */
function forgetRecords() {
  for (const path of LEAVES) localStorage.removeItem(`stoat.prefs.${path}`);
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.session.')) localStorage.removeItem(key);
}

beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(forgetRecords);
afterEach(async () => {
  cleanup();
  // An unmounting Stoat saves its session at once, and a closing store writes what it still holds, so the records
  // are removed after both have.
  await pause(50);
  forgetRecords();
});

it.each(['NothingSelected', 'OneBox', 'MixedSelection'])(
  'renders the %s story at its args and passes its play, as a story test does',
  async (name) => {
    // The story renders in a host as the workshop's does, plays, and unmounts; any fault on the way throws.
    await runStory(STORIES, name, FILE, TITLE);
  },
);

it("shows the same inspector in Stoat's sidebar, over the scene's selection", async () => {
  const view = render(<Stoat />);
  const tabs = within(await view.findByRole('tablist', { name: 'Panels' }));
  const inspector = () => within(view.getByRole('tabpanel', { name: 'Inspector' }));
  expect(inspector().getByText('Nothing selected')).toBeTruthy();
  expect(inspector().getByText('No box selected')).toBeTruthy();

  // Start and Work chosen in the list, whose rows read a node's name and then its page's.
  fireEvent.click(tabs.getByRole('tab', { name: 'Boxes' }));
  const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
  const row = (name: string) => list.getAllByRole('option')
    .find((option) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent === name)!;
  fireEvent.click(row('Start'));
  fireEvent.click(row('Work'), EXTEND);
  await expect.poll(() => row('Work').getAttribute('aria-selected')).toBe('true');
  expect(row('Start').getAttribute('aria-selected')).toBe('true');

  // The inspector the stories show: here the two boxes differ in place and in both paints.
  fireEvent.click(tabs.getByRole('tab', { name: 'Inspector' }));
  await expect.poll(() => view.queryByRole('tabpanel', { name: 'Inspector' })).not.toBeNull();
  const panel = inspector();
  expect(panel.getByText('2 selected')).toBeTruthy();
  const x = panel.getByLabelText('X') as HTMLInputElement;
  expect(x.value).toBe('');
  expect(x.placeholder).toBe('Mixed');
  const style = within(panel.getByRole('group', { name: 'Style' }));
  expect(style.getByRole('button', { name: 'Fill' }).textContent).toContain('Mixed');
  expect(style.getByRole('button', { name: 'Stroke' }).textContent).toContain('Mixed');
});

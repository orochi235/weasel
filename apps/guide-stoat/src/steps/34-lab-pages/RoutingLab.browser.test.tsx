import '@weasel-js/theme/tokens.css';
import '../../page.css';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { measurePath } from '@weasel-js/geom';
import { labIndexedDbAdapter, type PresentationState } from '@weasel-js/labkit';
import { ROUTE_BOXES } from './config';
import { DEFAULTS, route, type Point } from './route';
import { RoutingLab, STORAGE_KEY } from './RoutingLab';

// A canvas off the screen never paints.
beforeAll(async () => {
  await page.viewport(1200, 900);
});

/** Where the runner left the page's URL: a test that moves its hash or its query puts it back. */
const HOME = location.href;
/** Every record either page keeps starts with this: each page's own key's, and each one's presentation's. */
const PREFIX = `lk:${STORAGE_KEY}`;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const frame = () => new Promise((done) => requestAnimationFrame(done));
/** What the pages have stored, as text a poll can search. */
const stored = async () => JSON.stringify(await labIndexedDbAdapter.list(PREFIX));

/** IndexedDB outlives each test, so both pages' records are removed around every one. */
async function forgetLab() {
  for (const [key] of await labIndexedDbAdapter.list(PREFIX)) await labIndexedDbAdapter.delete(key);
}
beforeEach(forgetLab);
afterEach(async () => {
  cleanup();
  history.replaceState(history.state, '', HOME);
  // An unmounting lab sends what it still holds, its marks among it; its records are removed once that has landed.
  await pause(300);
  await forgetLab();
});

/** The lab in the page's own frame, as the guide shows it; answers its route trial once it has loaded. */
async function mount(): Promise<HTMLElement> {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  render(<div className="stoat-app"><div className="stoat-step"><RoutingLab /></div></div>, { container: root });
  return screen.findByLabelText('Trial Route');
}

/** A drag from one world point to another over a mark target, as a pointer makes it. The trial opens at zoom 1
 *  with no pan, so a world point is that many CSS pixels from the target's corner. */
async function drag(target: HTMLElement, from: Point, to: Point) {
  const box = target.getBoundingClientRect();
  const fire = (type: string, at: Point, buttons: number) =>
    target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons, clientX: box.left + at.x, clientY: box.top + at.y,
    }));
  fire('pointerdown', from, 1);
  for (let i = 1; i <= 8; i++) {
    fire('pointermove', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 }, 1);
    await frame();
  }
  fire('pointerup', to, 0);
  await frame();
}

/** A drag along a slider's track to each value in turn, let go at the last: one edit, as a pointer makes it. */
function slide(track: HTMLInputElement, values: number[]) {
  fireEvent.pointerDown(track, { pointerId: 1, button: 0 });
  for (const v of values) fireEvent.input(track, { target: { value: String(v) } });
  fireEvent.change(track, { target: { value: track.value } });
  fireEvent.pointerUp(track, { pointerId: 1 });
}

it('switches pages from the title, each page a hash route with its own instrument', async () => {
  await mount();
  expect(screen.queryByLabelText('Trial Scene')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /Routing lab/ }));
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Routing in a scene' }));
  await expect.poll(() => location.hash).toBe('#/scene');
  await screen.findByLabelText('Trial Scene', undefined, { timeout: 4000 });
  expect(screen.queryByLabelText('Trial Route')).toBeNull();

  // The second page's title is the same menu, marking the page that is open.
  await userEvent.click(screen.getByRole('button', { name: /Routing in a scene/ }));
  expect(await screen.findByRole('menuitem', { name: 'Routing in a scene' })).toHaveAttribute('aria-current', 'page');
  await userEvent.keyboard('{Escape}');
});

it("reads the route's length in the status strip", async () => {
  const trial = await mount();
  const { path } = route(ROUTE_BOXES.from, ROUTE_BOXES.to, DEFAULTS);
  await expect.poll(() => within(trial).getByLabelText('Route length').textContent)
    .toBe(`${measurePath(path)!.length.toFixed(0)} px`);
});

it('pins a mark with a status to the route, which Undo takes back, a lever that moves the route makes stale, and a reload keeps', {
  // Drawing a mark waits on frames; beside the rest of the browser project those can be slow.
  timeout: 45_000,
}, async () => {
  const trial = await mount();
  await userEvent.click(await screen.findByRole('button', { name: 'Rectangle' }));
  const target = await screen.findByRole('application', { name: 'Annotations on route' });
  // A box around the elbow's first corner.
  const [corner] = route(ROUTE_BOXES.from, ROUTE_BOXES.to, DEFAULTS).points;
  await drag(target, { x: corner.x - 20, y: corner.y - 20 }, { x: corner.x + 20, y: corner.y + 20 });

  // Read fresh each time: the Marks panel draws its rows anew as the marks change.
  const status = () => within(trial).queryByRole<HTMLSelectElement>('combobox', { name: 'Status of rect on route' });
  await expect.poll(status).not.toBeNull();
  await userEvent.click(within(trial).getByRole('button', { name: 'Undo' }));
  await expect.poll(() => within(trial).queryByText('No marks yet')).not.toBeNull();
  await userEvent.click(within(trial).getByRole('button', { name: 'Redo' }));
  await expect.poll(status).not.toBeNull();

  fireEvent.change(status()!, { target: { value: 'kink' } });
  await expect.poll(() => status()?.value).toBe('kink');

  // The corner radius is not one the target names, and Style is.
  const radius = within(trial).getByRole<HTMLInputElement>('slider', { name: 'Corner radius' });
  slide(radius, [0]);
  await expect.poll(() => radius.value).toBe('0');
  expect(within(trial).queryByText('stale')).toBeNull();
  // Straight up moves the route and no lever; back down, the mark is on its corner again.
  const box = within(trial).getByRole('button', { name: 'Move the second box' });
  fireEvent.keyDown(box, { key: 'ArrowUp' });
  await expect.poll(() => within(trial).queryByText('stale')).not.toBeNull();
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  await expect.poll(() => within(trial).queryByText('stale')).toBeNull();
  fireEvent.click(within(trial).getByRole('radio', { name: 'Curved' }));
  await expect.poll(() => within(trial).queryByText('stale')).not.toBeNull();

  // The marks are stored with the trial, so a second mount finds the mark and its status.
  await expect.poll(stored, { timeout: 4000 }).toContain('"kink"');
  cleanup();
  const again = await mount();
  await expect.poll(() => within(again).queryByRole<HTMLSelectElement>(
    'combobox', { name: 'Status of rect on route' },
  )?.value).toBe('kink');
});

it('presents one trial with no chrome, and posts its clock as the transport and a message play and pause it', async () => {
  const url = new URL(location.href);
  url.searchParams.set('present', '');
  history.replaceState(history.state, '', url);
  // --8<-- [start:presentation-states]
  // The lab posts to the window around its own. Tests run in the runner's frame, so that is the runner's page.
  const host = window.parent;
  const states: PresentationState[] = [];
  const hear = (event: MessageEvent) => {
    if (event.data?.type === 'labkit:state') states.push(event.data as PresentationState);
  };
  host.addEventListener('message', hear);
  try {
    await mount();
    expect(screen.queryByRole('button', { name: /Routing lab/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    await expect.poll(() => states.at(-1)?.playing).toBe(true);

    await userEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    await expect.poll(() => states.at(-1)?.playing).toBe(false);

    // A host page drives the clock with the same messages, posted to the lab's window.
    window.postMessage({ type: 'labkit:play' }, '*');
    await expect.poll(() => states.at(-1)?.playing).toBe(true);
    // --8<-- [end:presentation-states]
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  } finally {
    host.removeEventListener('message', hear);
  }
});

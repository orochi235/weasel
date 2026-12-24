import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => (disk.file ? new File([disk.file], 'stoat.json') : null),
}));

type At = { x: number; y: number };
type Mods = { shiftKey?: boolean; altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };
interface SavedNode {
  id: string;
  parent?: string;
  pose: At & { width: number; height: number };
  dependsOn?: string[];
  data?: { role?: string; text?: string };
}

const START = '#9ecae1';
/** At 100% the first page's units are the canvas's CSS pixels. These are on it, by what they are on. */
const ON_START: At = { x: 53, y: 53 };
const ON_HANDLE: At = { x: 180, y: 80 };
const ON_WORK: At = { x: 233, y: 53 };
const EXTEND: Mods = { metaKey: true, ctrlKey: true };

const forget = () => {
  for (const key of Object.keys(localStorage)) if (key.startsWith('stoat.')) localStorage.removeItem(key);
};
beforeEach(async () => {
  await page.viewport(1200, 900);
  forget();
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  disk.file = null;
  // An unmounting Stoat saves its session at once.
  await new Promise((done) => setTimeout(done, 50));
  forget();
});

function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Everything a canvas shows, as one string to compare. */
const look = (canvas: HTMLCanvasElement) => readCanvas(canvas, 0, 0, canvas.width, canvas.height).join();

/** The rect a canvas paints in Start's fill, in CSS pixels, or null while it shows none. */
function startOn(canvas: HTMLCanvasElement) {
  const bytes = readCanvas(canvas, 0, 0, canvas.width, canvas.height);
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < bytes.length; i += 4) {
    if (bytes[i] !== 0x9e || bytes[i + 1] !== 0xca || bytes[i + 2] !== 0xe1) continue;
    const x = (i / 4) % canvas.width;
    const y = canvas.height - 1 - Math.floor(i / 4 / canvas.width);
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  }
  return right < 0 ? null : { left: left / dpr, top: top / dpr, right: right / dpr, bottom: bottom / dpr };
}

/** Stoat at 100%, with ways to press on either canvas and read what the scene holds. */
async function atHome() {
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const button = (name: string) => view.getByRole('button', { name });
  const home = async () => {
    fireEvent.click(button('100%'));
    await expect.poll(() => colorAt(canvas, ON_START)).toBe(START);
  };
  await home();
  const pointer = (on: HTMLCanvasElement, type: string, at: At, mods: Mods = {}) => {
    const rect = on.getBoundingClientRect();
    on.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...mods,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const drag = (on: HTMLCanvasElement, from: At, to: At, mods: Mods = {}) => {
    pointer(on, 'pointerdown', from, mods);
    for (let i = 1; i <= 10; i++) {
      pointer(on, 'pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 }, mods);
    }
    pointer(on, 'pointerup', to, mods);
  };
  const click = (on: HTMLCanvasElement, at: At, mods: Mods = {}) => {
    pointer(on, 'pointerdown', at, mods);
    pointer(on, 'pointerup', at, mods);
  };
  /** Zooms with the wheel, its modifier held, about a canvas point. */
  const wheel = (on: HTMLCanvasElement, at: At, deltaY: number) => {
    const rect = on.getBoundingClientRect();
    on.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, ctrlKey: true, deltaY, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const tab = (name: string) => fireEvent.click(view.getByRole('tab', { name }));
  const row = async (name: string) => {
    tab('Boxes');
    const list = within(await view.findByRole('listbox', { name: 'Boxes' }));
    return list.getAllByRole('option').find((option) => option.querySelector('.stoat-list-row')?.firstElementChild?.textContent === name)!;
  };
  const select = async (name: string, mods: Mods = {}) => {
    fireEvent.click(await row(name), mods);
    await expect.poll(async () => (await row(name)).getAttribute('aria-selected')).toBe('true');
  };
  const history = within(view.getByRole('listbox', { name: 'History', hidden: true }));
  const entries = () => history.queryAllByRole('option', { hidden: true }).map((option) => option.textContent);
  const status = () => view.getByLabelText('File status').textContent;
  const saved = async () => {
    fireEvent.click(button('Save'));
    return (JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } }).scene.nodes;
  };
  /** Selects Start, and waits for the canvas to paint its connection handle where the backdrop was. */
  const showHandle = async () => {
    const bare = colorAt(canvas, ON_HANDLE);
    await select('Start');
    await expect.poll(() => colorAt(canvas, ON_HANDLE)).not.toBe(bare);
  };
  return { view, canvas, overview, button, showHandle, drag, click, wheel, tab, select, entries, status, saved };
}

it('draws a box into the group the canvas has entered, where it was drawn', async () => {
  const { view, canvas, click, drag, entries, saved } = await atHome();
  click(canvas, ON_WORK);
  click(canvas, ON_WORK);
  await new Promise((done) => setTimeout(done, 100));
  fireEvent.click(view.getByRole('button', { name: /^Box/ }));
  const before = entries();
  // In the gap between Work and Done, clear of every center and edge a box could snap to.
  drag(canvas, { x: 351, y: 51 }, { x: 389, y: 89 }, { ctrlKey: true });
  await expect.poll(entries).toEqual([...before, 'Draw box']);
  const nodes = await saved();
  const drawn = nodes.find((n) => n.data?.text === 'Drawn')!;
  const box = nodes.find((n) => n.id === drawn.parent)!;
  expect(box.parent).toBe('group');
  // The group's frame starts at (210, 30).
  expect(box.pose.x).toBeCloseTo(351 - 210, 0);
  expect(box.pose.y).toBeCloseTo(51 - 30, 0);
});

it('stops the wheel at the zoom the commands stop at', async () => {
  const { canvas, button, wheel } = await atHome();
  // Start is 120 wide with a 2-wide outline half inside it, so its fill shows the scale.
  const scale = () => {
    const start = startOn(canvas);
    return start ? (start.right - start.left) / 118 : 0;
  };
  // The view is the app's state, so each turn of the wheel zooms the one the last render set.
  for (let i = 0; i < 40; i++) {
    wheel(canvas, { x: 40, y: 40 }, -100);
    await new Promise((done) => setTimeout(done, 20));
  }
  await expect.poll(scale).toBeCloseTo(4, 1);
  fireEvent.click(button('Zoom in'));
  await new Promise((done) => setTimeout(done, 200));
  expect(scale()).toBeCloseTo(4, 1);
});

it("hides a page's paper with the page on both canvases, and undo brings it back", async () => {
  const { view, canvas, overview, tab, button } = await atHome();
  tab('Page 2');
  // An empty place on the second page, as the fit shows it, and one on the overview.
  const on: [HTMLCanvasElement, At][] = [[canvas, { x: 288.5, y: 211 }], [overview, { x: 178, y: 74 }]];
  const colors = () => on.map(([where, at]) => colorAt(where, at));
  await new Promise((done) => setTimeout(done, 200));
  const shown = colors();
  tab('Paint order');
  fireEvent.click(view.getByRole('checkbox', { name: 'Show page-2 (page)' }));
  await expect.poll(() => colors().map((color, i) => color === shown[i])).toEqual([false, false]);
  fireEvent.click(button('Undo'));
  await expect.poll(colors).toEqual(shown);
});

it('leaves a zoomed overview alone when a page is renamed, and fits it again when one is added', async () => {
  const { view, overview, wheel, button } = await atHome();
  for (let i = 0; i < 5; i++) wheel(overview, { x: 60, y: 60 }, -100);
  await new Promise((done) => setTimeout(done, 200));
  const before = look(overview);
  await userEvent.dblClick(view.getByRole('tab', { name: 'Page 1' }));
  await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}Cover{Enter}');
  await expect.poll(() => view.queryByRole('tab', { name: 'Cover' })).not.toBeNull();
  await new Promise((done) => setTimeout(done, 200));
  expect(look(overview) === before).toBe(true);
  fireEvent.click(button('Add page'));
  await expect.poll(() => look(overview) === before).toBe(false);
});

it('holds a box resized on the overview to the 60 by 40 minimum', async () => {
  const { overview, wheel, drag, select, entries, saved } = await atHome();
  await select('Start');
  for (let i = 0; i < 40; i++) {
    const start = startOn(overview);
    if (start && start.right - start.left > 80) break;
    wheel(overview, start ? { x: start.left, y: start.top } : { x: 20, y: 60 }, -60);
    await new Promise((done) => setTimeout(done, 50));
  }
  const start = startOn(overview)!;
  expect(start.right - start.left).toBeGreaterThan(80);
  const before = entries();
  drag(overview, { x: start.right + 1, y: start.bottom + 1 }, { x: start.left + 10, y: start.top + 5 }, { ctrlKey: true });
  await expect.poll(() => entries().length).toBe(before.length + 1);
  const { pose } = (await saved()).find((n) => n.id === 'start')!;
  expect(pose.width).toBeCloseTo(60, 3);
  expect(pose.height).toBeCloseTo(40, 3);
});

it('holds a connection to steps of 15 degrees with Shift', async () => {
  const { canvas, drag, showHandle, entries, saved } = await atHome();
  await showHandle();
  const before = entries();
  // Just under Done, and within 7.5 degrees of level from Start's center: Shift brings the end up onto Done.
  const under = { x: 515, y: 133 };
  drag(canvas, ON_HANDLE, under);
  await new Promise((done) => setTimeout(done, 100));
  expect(entries()).toEqual(before);
  drag(canvas, ON_HANDLE, under, { shiftKey: true });
  await expect.poll(entries).toEqual([...before, 'Connect']);
  expect((await saved()).find((n) => n.data?.role === 'link')?.dependsOn).toEqual(['start', 'done']);
});

it.each<[string, Mods]>([['Shift', { shiftKey: true }], ['Alt', { altKey: true }]])('takes a %s-click on a connection handle, and links nothing', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const { view, canvas, click, showHandle, entries } = await atHome();
  await showHandle();
  const before = entries();
  click(canvas, ON_HANDLE, mods);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.textContent).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

it('clears the status line on a paste that left nothing out, from memory or the system clipboard', async () => {
  // What a copy writes for the system clipboard, kept for a paste event to carry.
  const copies: ClipboardItem[] = [];
  vi.spyOn(navigator.clipboard, 'write').mockImplementation(async (items) => { copies.push(...items); });
  const { canvas, button, click, drag, select, showHandle, entries, status } = await atHome();
  await showHandle();
  drag(canvas, ON_HANDLE, { x: 280, y: 80 });
  await expect.poll(() => entries().at(-1)).toBe('Connect');
  const refused = () => button('Paste').getAttribute('aria-disabled') === 'true' || (button('Paste') as HTMLButtonElement).disabled;
  const copy = async () => {
    const n = copies.length;
    fireEvent.click(button('Copy'));
    await expect.poll(() => copies.length).toBe(n + 1);
    await expect.poll(refused).toBe(false);
    return (await copies[n].getType('text/plain')).text();
  };
  const pasteText = (text: string) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  };
  // The link alone leaves itself out; beside Later it is left out of a paste that makes something.
  click(canvas, { x: 200, y: 80 });
  await expect.poll(refused).toBe(true);
  const link = await copy();
  await select('Later', EXTEND);
  const partial = await copy();
  fireEvent.click(button('Paste'));
  await expect.poll(status).toBe('Paste left out 1: a node it follows was not copied with it');
  expect(entries().at(-1)).toBe('Paste');
  await select('Work');
  const whole = await copy();
  fireEvent.click(button('Paste'));
  await expect.poll(status).toBe('');

  for (const text of [link, partial]) {
    pasteText(text);
    await expect.poll(status).toBe('Paste left out 1: a node it follows was not copied with it');
    pasteText(whole);
    await expect.poll(status).toBe('');
  }
});

it("cuts a long name short in the Boxes list, with its page's name still in view", async () => {
  const { view, button, tab, saved, status } = await atHome();
  await saved();
  const long = 'A box whose label runs on for a whole sentence, well past the width of the sidebar';
  disk.file = new Blob([(await disk.file!.text()).replaceAll('"Start"', JSON.stringify(long))]);
  fireEvent.click(button('Open'));
  await expect.poll(status).toMatch(/^Opened/);
  tab('Boxes');
  await view.findByRole('listbox', { name: 'Boxes' });
  const row = [...view.container.querySelectorAll('.stoat-list-row')].find((el) => el.firstElementChild!.textContent === long)!;
  const [name, pageName] = [...row.children] as HTMLElement[];
  const bounds = row.closest('[role="option"]')!.getBoundingClientRect();
  expect(pageName.getBoundingClientRect().right).toBeLessThanOrEqual(bounds.right);
  expect(pageName.scrollWidth).toBeLessThanOrEqual(pageName.clientWidth);
  expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(pageName.getBoundingClientRect().left);
});

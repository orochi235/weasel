import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt, readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { Stoat } from './Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  downloadBlob: (blob: Blob) => { disk.file = blob; },
}));

type At = { x: number; y: number };
type Mods = { shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };
interface SavedNode {
  id: string;
  pose: At & { width: number; height: number };
}

/** At 100% the first page's units are the canvas's CSS pixels. These are on it, by what they are on. */
const ON_START: At = { x: 53, y: 53 };
const ON_LANE: At = { x: 310, y: 230 };
const ON_HANDLE: At = { x: 180, y: 80 };
const WORK_CENTER: At = { x: 280, y: 80 };

beforeEach(async () => {
  await page.viewport(1200, 900);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  disk.file = null;
});

/** The pixel a canvas painted at a CSS-pixel point, as `[r, g, b, a]`. */
function pixel(canvas: HTMLCanvasElement, at: At) {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  return [...pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr))];
}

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
  fireEvent.click(button('100%'));
  await expect.poll(() => pixel(canvas, ON_START)).toEqual([0x9e, 0xca, 0xe1, 0xff]);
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
  /** Selects Start, and waits for the canvas to paint its connection handle where the backdrop was. */
  const selectStart = async () => {
    const bare = pixel(canvas, ON_HANDLE);
    fireEvent.click(within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name: /^Start/ }));
    await expect.poll(() => pixel(canvas, ON_HANDLE)).not.toEqual(bare);
  };
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  return { view, canvas, overview, button, drag, click, selectStart, entries };
}

it.each<[string, string | RegExp, string[]]>([
  ['the page', 'Show page-1 (page)', ['Page 2']],
  ['the page run', /^Show .* \(page run\)$/, []],
])("hides Page 1's paper and caption with %s, moves nothing, and brings them back on undo", async (_name, row, left) => {
  const { view, canvas, overview, button } = await atHome();
  await expect.poll(() => startOn(overview)).not.toBeNull();
  // A place in the lane on the overview, worked out from where the overview shows Start.
  const start = startOn(overview)!;
  const scale = (start.right - start.left) / 118;
  const small = { x: start.left + (ON_LANE.x - 41) * scale, y: start.top + (ON_LANE.y - 41) * scale };
  // Nothing but paper is opaque there once the lane is hidden with its page.
  const papered = () => [pixel(canvas, ON_LANE)[3] === 255, pixel(overview, small)[3] === 255];
  const captions = () => [...view.container.querySelectorAll<HTMLElement>('.stoat-page-caption')];
  const places = () => captions().map((caption) => [caption.textContent, caption.style.cssText]);
  const before = places();
  expect(before.map(([name]) => name)).toEqual(['Page 1', 'Page 2']);
  expect(papered()).toEqual([true, true]);

  fireEvent.click(view.getByRole('checkbox', { name: row }));
  await expect.poll(papered).toEqual([false, false]);
  expect(places()).toEqual(before.filter(([name]) => left.includes(name!)));

  fireEvent.click(button('Undo'));
  await expect.poll(papered).toEqual([true, true]);
  expect(places()).toEqual(before);
  expect(startOn(overview)).toEqual(start);
});

it('holds a box resized on the overview to the 60 by 40 minimum', async () => {
  const { overview, button, drag, selectStart, entries } = await atHome();
  await selectStart();
  // Zoom the overview about Start until its handles are clear of one another.
  for (let i = 0; i < 40; i++) {
    const start = startOn(overview);
    if (start && start.right - start.left > 80) break;
    const rect = overview.getBoundingClientRect();
    overview.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, ctrlKey: true, deltaY: -60,
      clientX: rect.left + (start?.left ?? 20), clientY: rect.top + (start?.top ?? 60),
    }));
    await new Promise((done) => setTimeout(done, 50));
  }
  const start = startOn(overview)!;
  expect(start.right - start.left).toBeGreaterThan(80);
  const before = entries();
  drag(overview, { x: start.right + 1, y: start.bottom + 1 }, { x: start.left + 10, y: start.top + 5 }, { ctrlKey: true });
  await expect.poll(() => entries().length).toBe(before.length + 1);
  fireEvent.click(button('Save'));
  const { scene } = JSON.parse(await disk.file!.text()) as { scene: { nodes: SavedNode[] } };
  const { pose } = scene.nodes.find((node) => node.id === 'start')!;
  expect(pose.width).toBeCloseTo(60, 3);
  expect(pose.height).toBeCloseTo(40, 3);
});

it('keeps the log and the sidebar their height in a short frame, and scrolls to them', async () => {
  await page.viewport(1000, 300);
  const view = render(<div style={{ height: 300 }}><Stoat /></div>);
  const app = view.container.querySelector<HTMLElement>('.stoat')!;
  const canvas = view.container.querySelector('canvas')!;
  for (let i = 0; i < 8; i++) {
    const rect = canvas.getBoundingClientRect();
    const at = { bubbles: true, pointerId: 1, isPrimary: true, button: 0, clientX: rect.left + 300, clientY: rect.top + 315 };
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0 }));
  }
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.children.length).toBe(5);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  expect(log.getBoundingClientRect().height).toBeCloseTo(6 * rem, 0);
  expect(log.scrollHeight).toBeGreaterThan(log.clientHeight);

  const main = view.container.querySelector('.stoat-main')!.getBoundingClientRect();
  const panels = view.getByRole('complementary', { name: 'Panels' });
  expect(panels.getBoundingClientRect().height).toBeCloseTo(main.height, 0);
  expect(panels.scrollHeight).toBeGreaterThan(panels.clientHeight);

  app.scrollTop = app.scrollHeight;
  expect(log.getBoundingClientRect().bottom).toBeLessThanOrEqual(app.getBoundingClientRect().bottom);
});

it.each<[string, Mods]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }], ['Meta', { metaKey: true }],
])('takes a press on a connection handle with %s held: a click links nothing, and a drag links', async (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const { view, canvas, click, drag, selectStart, entries } = await atHome();
  await selectStart();
  const before = entries();
  click(canvas, ON_HANDLE, mods);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  await expect.poll(() => log.textContent).toContain('stoat.connect.grab');
  expect(entries()).toEqual(before);
  drag(canvas, ON_HANDLE, WORK_CENTER, mods);
  await expect.poll(entries).toEqual([...before, 'Connect']);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

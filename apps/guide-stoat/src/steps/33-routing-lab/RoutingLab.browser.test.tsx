import '@weasel-js/theme/tokens.css';
import '../../page.css';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { pointAlongPath } from '@weasel-js/core';
import { readCanvas } from '@weasel-js/core/testing/canvasPixels';
import { labIndexedDbAdapter } from '@weasel-js/labkit';
import { ROUTE_BOXES } from './config';
import { ROUTE_LAYERS } from './layers';
import { DEFAULTS, route, type Point, type Rect } from './route';
import { LINK_INK, SCENE_BOXES } from './routingScene';
import { RoutingLab, STORAGE_KEY } from './RoutingLab';

// Two trials share the lab's width, and a canvas off the screen never paints.
beforeAll(async () => {
  await page.viewport(1600, 900);
});

/** Every record the lab keeps starts with this: its own key's, and its presentation's. */
const PREFIX = `lk:${STORAGE_KEY}`;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** What the lab has stored, as text a poll can search. */
const stored = async () => JSON.stringify(await labIndexedDbAdapter.list(PREFIX));

/** IndexedDB outlives each test, so the lab's records are removed around every one. */
async function forgetLab() {
  for (const [key] of await labIndexedDbAdapter.list(PREFIX)) await labIndexedDbAdapter.delete(key);
}
beforeEach(forgetLab);
afterEach(async () => {
  cleanup();
  // An unmounting lab sends what it still holds; its records are removed once that has landed.
  await pause(200);
  await forgetLab();
});

/** The lab in the page's own frame, as the guide shows it; answers its opening trial once it has loaded. */
async function mount(): Promise<HTMLElement> {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  render(<div className="stoat-app"><div className="stoat-step"><RoutingLab /></div></div>, { container: root });
  return screen.findByLabelText('Trial Route');
}

/** The canvas one of the route trial's layers draws on: the stack holds one per layer, in drawing order. */
const layer = (trial: HTMLElement, id: string) =>
  trial.querySelectorAll<HTMLCanvasElement>('.lk-canvas-stack__canvas')[ROUTE_LAYERS.findIndex((l) => l.id === id)];
/** How opaque a layer is at a world point. The trial opens at zoom 1 with no pan, so that is a CSS pixel. */
function alphaAt(canvas: HTMLCanvasElement, at: Point): number {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  return canvas.getContext('2d')!.getImageData(Math.round(at.x * dpr), Math.round(at.y * dpr), 1, 1).data[3];
}
/** Whether a layer has drawn anything at all. */
function inked(canvas: HTMLCanvasElement): boolean {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  return data.some((v, i) => i % 4 === 3 && v > 0);
}
/** A drag along a slider's track to each value in turn, let go at the last: one edit, as a pointer makes it. */
function slide(track: HTMLInputElement, values: number[]) {
  fireEvent.pointerDown(track, { pointerId: 1, button: 0 });
  for (const v of values) fireEvent.input(track, { target: { value: String(v) } });
  fireEvent.change(track, { target: { value: track.value } });
  fireEvent.pointerUp(track, { pointerId: 1 });
}
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const center = (box: Rect): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

it('routes an elbow out of the side facing the other box, turning halfway across the gap', () => {
  const { from, to } = ROUTE_BOXES;
  const start = { x: from.x + from.width, y: center(from).y };
  const end = { x: to.x, y: center(to).y };
  const r = route(from, to, DEFAULTS);
  expect(r.side).toBe('right');
  expect(r.stub).toBe((end.x - start.x) / 2);
  expect(r.points).toEqual([{ x: start.x + r.stub, y: start.y }, { x: start.x + r.stub, y: end.y }]);
});

it('keeps a pinned side and stub, and arrives along the same axis', () => {
  const { from, to } = ROUTE_BOXES;
  const r = route(from, to, { ...DEFAULTS, side: 'bottom', stub: 20 });
  const turn = { x: center(from).x, y: from.y + from.height + 20 };
  expect(r.points).toEqual([turn, { x: center(to).x, y: turn.y }]);
  const end = pointAlongPath(r.path, 1)!.point;
  expect(end.x).toBeCloseTo(center(to).x);
  expect(end.y).toBeCloseTo(to.y);
});

it('pulls a curve toward control points out of each side, further with more tension', () => {
  const { from, to } = ROUTE_BOXES;
  const loose = route(from, to, { ...DEFAULTS, style: 'curved', tension: 0.8 });
  const tight = route(from, to, { ...DEFAULTS, style: 'curved', tension: 0.2 });
  expect(loose.points[0].y).toBe(center(from).y);
  expect(loose.points[1].y).toBe(center(to).y);
  expect(loose.points[0].x).toBeGreaterThan(tight.points[0].x);
  const start = pointAlongPath(loose.path, 0)!.point;
  expect(start.x).toBeCloseTo(from.x + from.width);
  expect(start.y).toBeCloseTo(center(from).y);
});

it('opens on one trial of the route, where a slider drag redraws the route and is one undo step', async () => {
  const trial = await mount();
  expect(screen.getAllByLabelText('Trial Route')).toHaveLength(1);
  expect(screen.queryByLabelText('Trial Scene')).toBeNull();
  const opening = route(ROUTE_BOXES.from, ROUTE_BOXES.to, DEFAULTS);
  const [corner, far] = opening.points;
  const canvas = layer(trial, 'route');
  // Drawn along the upright leg, and bare at the sharp corner the rounded one cuts across.
  await expect.poll(() => alphaAt(canvas, midpoint(corner, far))).toBeGreaterThan(0);
  expect(alphaAt(canvas, corner)).toBe(0);

  const radius = within(trial).getByRole<HTMLInputElement>('slider', { name: 'Corner radius' });
  slide(radius, [DEFAULTS.radius / 2, 0]);
  await expect.poll(() => alphaAt(canvas, corner)).toBeGreaterThan(0);
  expect(radius.value).toBe('0');

  // One Undo takes the whole drag back, past the value it went through.
  await userEvent.click(within(trial).getByRole('button', { name: 'Undo' }));
  await expect.poll(() => radius.value).toBe(String(DEFAULTS.radius));
  await expect.poll(() => alphaAt(canvas, corner)).toBe(0);
});

it('reads the stub the route chose until an edit pins it', async () => {
  const trial = await mount();
  // Read fresh each time: a row that pins may draw its controls anew.
  const stub = () => within(trial).getByRole<HTMLInputElement>('spinbutton', { name: 'Stub' });
  const pinned = () => within(trial).getByRole('button', { name: 'Pin Stub' }).getAttribute('aria-pressed');
  const chosen = route(ROUTE_BOXES.from, ROUTE_BOXES.to, DEFAULTS).stub;
  await expect.poll(() => stub().value).toBe(String(chosen));
  expect(pinned()).toBe('false');

  await userEvent.fill(stub(), String(chosen - 30));
  await userEvent.keyboard('{Enter}');
  await expect.poll(pinned).toBe('true');
  expect(stub().value).toBe(String(chosen - 30));
});

it('runs the marker on the clock, and hides a layer from the list', async () => {
  const trial = await mount();
  const marker = layer(trial, 'marker');
  await expect.poll(() => inked(marker)).toBe(true);
  const first = marker.toDataURL();
  await expect.poll(() => marker.toDataURL()).not.toBe(first);

  const construction = layer(trial, 'construction');
  const [corner] = route(ROUTE_BOXES.from, ROUTE_BOXES.to, DEFAULTS).points;
  await expect.poll(() => alphaAt(construction, corner)).toBeGreaterThan(0);
  await userEvent.click(within(trial).getByRole('checkbox', { name: 'Show Construction' }));
  await expect.poll(() => getComputedStyle(construction).display).toBe('none');
});

/** Whether the scene's canvas painted a link within `reach` CSS pixels of a point: one pixel of the link's ink in
 *  the square is enough, since a line's edge pixels are blends. */
function linkNear(canvas: HTMLCanvasElement, at: Point, reach = 4): boolean {
  const ink = [1, 3, 5].map((i) => parseInt(LINK_INK.slice(i, i + 2), 16));
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const side = Math.round(2 * reach * dpr) + 1;
  const bytes = readCanvas(canvas, Math.round((at.x - reach) * dpr), Math.round((at.y - reach) * dpr), side, side);
  for (let i = 0; i < bytes.length; i += 4) {
    if (ink.every((c, k) => Math.abs(bytes[i + k] - c) <= 24)) return true;
  }
  return false;
}

it('adds a scene trial, where dragging a box routes its link again and Undo steps the drag', async () => {
  await mount();
  await userEvent.click(screen.getByRole('button', { name: 'Add trial' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Scene' }));
  const trial = await screen.findByLabelText('Trial Scene');
  // The trial is labeled before its scene has loaded and mounted a canvas.
  await expect.poll(() => trial.querySelector('canvas')).not.toBeNull();
  const canvas = trial.querySelector('canvas')!;
  // The middle of the upright leg of the link from a to b, with b where it opens and 100 units to the right.
  const { a, b } = SCENE_BOXES;
  const moved = { ...b, x: b.x + 100 };
  const legOf = (to: Rect) => {
    const [p, q] = route(a, to, DEFAULTS).points;
    return midpoint(p, q);
  };
  const before = legOf(b);
  const after = legOf(moved);
  await expect.poll(() => linkNear(canvas, before)).toBe(true);
  expect(linkNear(canvas, after)).toBe(false);

  // The scene opens at its home view, where a world point is a CSS pixel from the canvas's corner.
  const pointer = (type: string, at: Point) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const from = center(b);
  pointer('pointerdown', from);
  for (let i = 1; i <= 10; i++) pointer('pointermove', { x: from.x + 10 * i, y: from.y });
  pointer('pointerup', { x: from.x + 100, y: from.y });
  await expect.poll(() => linkNear(canvas, after)).toBe(true);
  expect(linkNear(canvas, before)).toBe(false);

  await userEvent.click(within(trial).getByRole('button', { name: 'Undo' }));
  await expect.poll(() => linkNear(canvas, before)).toBe(true);
  expect(linkNear(canvas, after)).toBe(false);
});

it('finds the lab as it was left after a reload', async () => {
  const trial = await mount();
  fireEvent.click(within(trial).getByRole('radio', { name: 'Curved' }));
  // The lab stores a change after a pause; the poll waits on the record, not on the pause.
  await expect.poll(stored, { timeout: 4000 }).toContain('"curved"');
  cleanup();
  const again = await mount();
  expect(within(again).getByRole('radio', { name: 'Curved' })).toBeChecked();
});

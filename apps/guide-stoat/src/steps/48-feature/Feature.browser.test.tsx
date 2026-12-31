import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { HOME_VIEW, type RectPose } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { lerpPoint, viewWorldToScreen } from '@weasel-js/geom';
import { isApplePlatform } from '@weasel-js/gestures';
import { CENTER_REACH_PX } from './centers';
import { ID, createFeatureScene } from './document';
import { Feature } from './Feature';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

type At = { x: number; y: number };

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The canvas pixel under a point given in CSS pixels from the canvas's corner, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** A box's pose and its two colors, as the example's document holds them. */
function boxOf(id: NodeId): { pose: RectPose; fill: string; stroke: string } {
  const node = createFeatureScene().get(id)!;
  const data = node.data;
  if (data?.role !== 'box' || !isSolidPaint(data.fill.paint) || !isSolidPaint(data.stroke.paint)) {
    throw new Error(`${id} is not a box in solid colors`);
  }
  return { pose: node.pose, fill: data.fill.paint.color, stroke: data.stroke.paint.color };
}

const centerOf = (pose: RectPose): At => ({ x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 });

/** The example, with ways to drag and turn the wheel on its canvas and to read its palette, its history, and its
 *  pixels. The view opens at home, so `screen` places a world point on the canvas. */
function mount() {
  const app = render(<Feature />);
  const canvas = app.container.querySelector('canvas')!;
  const screen = (at: At) => viewWorldToScreen(HOME_VIEW, at);
  const pointer = (type: string, at: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** Presses at `from`, moves in steps to `to`, and lets go. Both are CSS pixels from the canvas's corner. */
  const drag = (from: At, to: At) => {
    pointer('pointerdown', from);
    for (let i = 1; i <= 10; i++) pointer('pointermove', lerpPoint(from, to, i / 10));
    pointer('pointerup', to);
  };
  /** One turn of the wheel over `at`, in pixels. */
  const wheel = (at: At, deltaX: number) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, deltaX, deltaY: 0, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  /** The palette's buttons named `name`: none while the canvas mounts no such tool. */
  const tools = (name: string) => app.queryAllByRole('toolbar', { name: 'Tools' })
    .flatMap((bar) => within(bar).queryAllByRole('button', { name }));
  const editing = () => within(app.getByRole('toolbar', { name: 'Feature' })).getByRole('checkbox', { name: 'Editing' });
  const entries = () => within(app.getByRole('listbox', { name: 'History' })).getAllByRole('option')
    .map((option) => option.textContent);
  const entry = (name: string) => within(app.getByRole('listbox', { name: 'History' })).getByRole('option', { name });
  /** Whether the history stands at the entry named `name`. */
  const standsAt = (name: string) => entry(name).getAttribute('aria-selected') === 'true';
  /** Cmd+Z, or Ctrl+Z off a Mac, on the canvas. */
  const undoKey = () => fireEvent.keyDown(canvas, {
    key: 'z', code: 'KeyZ', [isApplePlatform() ? 'metaKey' : 'ctrlKey']: true,
  });
  return { color: (at: At) => colorAt(canvas, at), screen, drag, wheel, tools, editing, entries, entry, standsAt, undoKey };
}

it('draws a box with the feature\'s painter, rounding off the corner the kit\'s plain rect would stroke', async () => {
  const app = mount();
  const work = boxOf(ID.work);
  await expect.poll(() => app.color(app.screen(centerOf(work.pose)))).toBe(work.fill);
  // The pose's own corner lies outside the rounded box, so it is neither of the box's colors.
  expect([work.fill, work.stroke]).not.toContain(app.color(app.screen({ x: work.pose.x, y: work.pose.y })));
});

it('offers the feature\'s Box tool, whose drag adds one undo entry', async () => {
  const app = mount();
  const work = boxOf(ID.work);
  const done = boxOf(ID.done);
  await expect.poll(() => app.color(app.screen(centerOf(work.pose)))).toBe(work.fill);
  await expect.poll(() => app.tools('Box')).toHaveLength(1);
  fireEvent.click(app.tools('Box')[0]!);
  await expect.poll(() => app.tools('Box')[0]?.getAttribute('aria-current')).toBe('true');

  // A box's size, starting half a box right of Work and level with Done's top: clear of every box.
  const from = { x: work.pose.x + 1.5 * work.pose.width, y: done.pose.y };
  const to = { x: from.x + work.pose.width, y: from.y + work.pose.height };
  app.drag(app.screen(from), app.screen(to));
  await expect.poll(app.entries).toEqual(['Earliest retained state', 'Draw box']);
});

it('snaps a dragged box\'s center onto another box\'s, from within the source\'s reach', async () => {
  const app = mount();
  const work = boxOf(ID.work);
  const done = boxOf(ID.done);
  await expect.poll(() => app.color(app.screen(centerOf(done.pose)))).toBe(done.fill);

  // Done is dragged by its center to half the source's reach right of Work's center.
  const middle = centerOf(work.pose);
  const target = app.screen(middle);
  app.drag(app.screen(centerOf(done.pose)), { x: target.x + CENTER_REACH_PX / 2, y: target.y });
  // Landed on Work's center, Done's left edge is half its width left of it. A quarter of the reach inside that edge,
  // and a quarter of Done's height above the center, is Done's fill; unsnapped, Done stops short of it and Work's
  // fill shows there.
  const edge = app.screen({ x: middle.x - done.pose.width / 2, y: middle.y - done.pose.height / 4 });
  const inside = { x: edge.x + CENTER_REACH_PX / 4, y: edge.y };
  await expect.poll(() => app.color(inside)).toBe(done.fill);
});

it('holds a resized box to the feature\'s smallest size', async () => {
  const app = mount();
  const { pose, fill } = boxOf(ID.start);
  const handle = app.screen({ x: pose.x + pose.width, y: pose.y + pose.height });
  const unselected = app.color(handle);
  const center = app.screen(centerOf(pose));
  app.drag(center, center);
  // The handles are drawn on a later frame than the click, and a press lands on a handle only once it is there.
  await expect.poll(() => app.color(handle)).not.toBe(unselected);

  // Unheld, this drag would leave Start a quarter of its size. Held, it is 60 by 40, its top-left corner fixed.
  app.drag(handle, app.screen({ x: pose.x + pose.width / 4, y: pose.y + pose.height / 4 }));
  await expect.poll(app.entries).toEqual(['Earliest retained state', 'Resize']);
  await expect.poll(() => app.color(center)).not.toBe(fill);
  expect(app.color(app.screen({ x: pose.x + 50, y: pose.y + 30 }))).toBe(fill);
});

it('draws the boxes with the runtime half alone, and offers no Box tool', async () => {
  const app = mount();
  const start = boxOf(ID.start);
  await expect.poll(() => app.tools('Box')).toHaveLength(1);
  fireEvent.click(app.editing());
  await expect.poll(() => app.tools('Box')).toHaveLength(0);

  // The wheel pans a player's canvas by a box's width, so the frame that shows Start there was painted with only
  // the runtime half on.
  const center = app.screen(centerOf(start.pose));
  app.wheel(center, -start.pose.width);
  await expect.poll(() => app.color({ x: center.x + start.pose.width, y: center.y })).toBe(start.fill);
});

it('leaves the hand in the palette with Editing off, active, so a drag pans; and Select again with it on', async () => {
  const app = mount();
  const start = boxOf(ID.start);
  const current = (name: string) => app.tools(name)[0]?.getAttribute('aria-current');
  await expect.poll(() => current('Select')).toBe('true');
  fireEvent.click(app.editing());
  await expect.poll(() => app.tools('Select')).toHaveLength(0);
  await expect.poll(() => current('Hand')).toBe('true');

  // A primary drag from Start's center pans by a box's width, so Start's fill shows that far along.
  const center = app.screen(centerOf(start.pose));
  app.drag(center, { x: center.x + start.pose.width, y: center.y });
  await expect.poll(() => app.color({ x: center.x + start.pose.width, y: center.y })).toBe(start.fill);

  fireEvent.click(app.editing());
  await expect.poll(() => current('Select')).toBe('true');
});

it('refuses undo, from the history and from the keys, while Editing is off', async () => {
  const app = mount();
  const work = boxOf(ID.work);
  await expect.poll(() => app.color(app.screen(centerOf(work.pose)))).toBe(work.fill);
  const from = app.screen(centerOf(work.pose));
  app.drag(from, { x: from.x, y: from.y + work.pose.height });
  await expect.poll(app.entries).toHaveLength(2);
  const moved = app.entries()[1]!;

  fireEvent.click(app.editing());
  await expect.poll(() => app.tools('Box')).toHaveLength(0);
  fireEvent.click(app.entry('Earliest retained state'));
  fireEvent.keyDown(app.entry('Earliest retained state'), { key: 'Enter' });
  app.undoKey();
  expect(app.standsAt(moved)).toBe(true);

  fireEvent.click(app.editing());
  await expect.poll(() => app.tools('Box')).toHaveLength(1);
  fireEvent.click(app.entry('Earliest retained state'));
  await expect.poll(() => app.standsAt('Earliest retained state')).toBe(true);
});

it('keeps the canvas and the history inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Feature />, 'Resize history');
});

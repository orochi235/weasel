import '@weasel-js/theme/tokens.css';
import { cleanup, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { HOME_VIEW, WeaselProvider, type RectPose } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { lerpPoint, viewWorldToScreen } from '@weasel-js/geom';
import { VIEWER_ICONS } from './icons';
import { ID, openSavedDocument, type ViewerScene } from './document';
import { ViewerApp } from './Viewer';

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

/** A box's pose and fill, as the scene holds them. */
function boxOf(scene: ViewerScene, id: NodeId): { pose: RectPose; fill: string } {
  const node = scene.get(id)!;
  const data = node.data;
  if (data?.role !== 'box' || !isSolidPaint(data.fill.paint)) throw new Error(`${id} is not a box in a solid fill`);
  return { pose: node.pose, fill: data.fill.paint.color };
}

/** A point inside a box, a quarter of its height down from its top: its fill, clear of its stroke and of the label
 *  centered in it. */
const fillPointOf = (pose: RectPose): At => ({ x: pose.x + pose.width / 2, y: pose.y + pose.height / 4 });

/** The viewer on a fresh copy of the saved document, with ways to place a world point on the canvas, to drag on it,
 *  and to read its pixels and its palette. The view opens at home. */
function mount() {
  const scene = openSavedDocument();
  const app = render(<WeaselProvider icons={VIEWER_ICONS}><ViewerApp scene={scene} /></WeaselProvider>);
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
  /** The palette's buttons, every one or those named `name`: none until the canvas mounts its tools. */
  const tools = (name?: string) => app.queryAllByRole('toolbar', { name: 'Tools' })
    .flatMap((bar) => within(bar).queryAllByRole('button', name === undefined ? {} : { name }));
  return { scene, color: (at: At) => colorAt(canvas, at), screen, drag, tools };
}

it('draws each box of the saved document in its fill', async () => {
  const app = mount();
  for (const id of [ID.start, ID.work, ID.done]) {
    const box = boxOf(app.scene, id);
    await expect.poll(() => app.color(app.screen(fillPointOf(box.pose)))).toBe(box.fill);
  }
});

it('offers the hand, already on, and no tool that edits', async () => {
  const app = mount();
  await expect.poll(() => app.tools('Hand')).toHaveLength(1);
  expect(app.tools()).toHaveLength(1);
  expect(app.tools('Hand')[0]!.getAttribute('aria-current')).toBe('true');
});

it('draws the hand\'s glyph from the viewer\'s own tables, core\'s and ui\'s', async () => {
  const app = mount();
  await expect.poll(() => app.tools('Hand')).toHaveLength(1);
  await expect.poll(() => app.tools('Hand')[0]!.querySelector('svg :is(path, use, circle, rect, polygon, polyline, line)'))
    .not.toBeNull();
});

it('pans the view on a drag that starts on a box, and moves no box', async () => {
  const app = mount();
  const start = boxOf(app.scene, ID.start);
  const work = boxOf(app.scene, ID.work);
  await expect.poll(() => app.color(app.screen(fillPointOf(start.pose)))).toBe(start.fill);
  await expect.poll(() => app.tools('Hand')[0]?.getAttribute('aria-current')).toBe('true');

  // Half a box across and a box down. Where the pan draws Start and Work, the canvas showed neither before it.
  const by = { x: start.pose.width / 2, y: start.pose.height };
  const panned = (pose: RectPose): At => {
    const at = app.screen(fillPointOf(pose));
    return { x: at.x + by.x, y: at.y + by.y };
  };
  expect(app.color(panned(start.pose))).not.toBe(start.fill);
  expect(app.color(panned(work.pose))).not.toBe(work.fill);

  const from = app.screen(fillPointOf(start.pose));
  app.drag(from, { x: from.x + by.x, y: from.y + by.y });
  // Work moved on screen with Start, though the drag never touched it: the view moved, not a box.
  await expect.poll(() => app.color(panned(work.pose))).toBe(work.fill);
  expect(app.color(panned(start.pose))).toBe(start.fill);
  expect(app.scene.get(ID.start)!.pose).toEqual(start.pose);
  expect(app.scene.canUndo()).toBe(false);
});

it.each([['macOS', 'Cmd'], ['Windows', 'Ctrl'], ['Linux', 'Ctrl']])('names the zoom key of %s', (platform, key) => {
  // Over the browser's own, which sits on the prototype.
  Object.defineProperty(navigator, 'userAgentData', { configurable: true, value: { platform } });
  try {
    const app = render(<WeaselProvider icons={VIEWER_ICONS}><ViewerApp scene={openSavedDocument()} /></WeaselProvider>);
    expect(app.getByText(/to zoom$/).textContent).toContain(`${key}+scroll to zoom`);
  } finally {
    Reflect.deleteProperty(navigator, 'userAgentData');
  }
});

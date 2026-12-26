import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { add, dot, intersectRayPlane, pointOnRay, sub, type Vec3 } from '@weasel-js/geom/3d';
import {
  aabbOfPose, axisHandles, cameraViewProjection, projectAabbToScreen, projectPoint, rayThroughScreenPoint,
  type Viewport3d,
} from '@weasel-js/kernel3d';
import { faceColor } from './renderer';
import { HOME, ID, createRoom } from './roomScene';
import { Room } from './Room';

type At = { x: number; y: number };

/** The world's up: the floor's top faces it, and a box moved on the floor keeps its height along it. */
const UP: Vec3 = { x: 0, y: 1, z: 0 };
/** A spot on the floor's top between the camera and every box, so nothing stands over it as the room opens. */
const OPEN_FLOOR: Vec3 = { x: -1, y: 0, z: 2.4 };
/** How far the test drags a box, in CSS pixels. */
const DRAG: At = { x: 60, y: 30 };
/** Inside a box, toward its corner away from every axis handle, which run out of its middle along +x, +y and +z. */
const OFF_HANDLES: Vec3 = { x: -0.35, y: -0.35, z: -0.35 };

const ROOM = createRoom();
const RED = ROOM.get(ID.red)!;
const FLOOR = ROOM.get(ID.floor)!;
/** Red's position as the room opens. */
const RED_AT = [RED.pose.position.x, RED.pose.position.y, RED.pose.position.z];

// A canvas off the screen never paints.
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

/** Where the ray through a point of the pane meets the plane through `p` level with the floor. */
function onLevel(vp: Viewport3d, at: At, p: Vec3): Vec3 {
  const rect = { x: 0, y: 0, width: vp.width, height: vp.height };
  const ray = rayThroughScreenPoint(at, rect, cameraViewProjection(vp.camera, vp.width / vp.height))!;
  return pointOnRay(ray, intersectRayPlane(ray, UP, dot(UP, p))!);
}

/** The example once the renderer has drawn the floor, with readers for what it shows. Every control is found afresh
 *  on each use, in the bar that holds it. */
async function mount() {
  const app = render(<Room />);
  const canvas = app.getByRole('region', { name: 'Room' }).querySelector('canvas')!;
  const readout = app.getByRole('group', { name: 'Readout' });
  /** The pane as the deps see it while the camera is at home: that camera over the canvas's size. */
  const home = (): Viewport3d => {
    const { width, height } = canvas.getBoundingClientRect();
    return { camera: HOME, width, height };
  };
  /** Where a world point is drawn while the camera is at home, in CSS pixels from the canvas's corner. */
  const at = (p: Vec3) => projectPoint(p, home())!;
  const pointer = (type: string, p: At) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + p.x, clientY: rect.top + p.y,
    }));
  };
  const figure = (label: 'Box' | 'Position' | 'Camera') =>
    within(readout).getByText(label).nextElementSibling!.textContent!;
  const button = (bar: 'Tools' | 'Edit', name: string) =>
    within(app.getByRole('toolbar', { name: bar })).getByRole('button', { name }) as HTMLButtonElement;
  // The floor's top, lit from above: the canvas has taken its size, and the renderer has drawn.
  await expect.poll(() => colorAt(canvas, at(OPEN_FLOOR))).toBe(faceColor(FLOOR.data.rgb, UP));
  return {
    home,
    at,
    figure,
    /** The position the readout shows, as x, y, and z. */
    position: () => figure('Position').replaceAll('−', '-').split(',').map(Number),
    click: (p: At) => {
      pointer('pointerdown', p);
      pointer('pointerup', p);
    },
    /** Presses at `from`, moves in steps to `to`, and lets go. */
    drag: (from: At, to: At) => {
      pointer('pointerdown', from);
      for (let i = 1; i <= 10; i++) {
        pointer('pointermove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
      }
      pointer('pointerup', to);
    },
    press: (bar: 'Tools' | 'Edit', name: string) => fireEvent.click(button(bar, name)),
    /** Whether an Edit button runs: the kit marks one that refuses `disabled`, or `aria-disabled` with a reason. */
    enabled: (name: string) => {
      const b = button('Edit', name);
      return !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    },
  };
}

it('selects the box a click lands on, and clears the selection on a click on open floor', async () => {
  const app = await mount();
  expect(app.figure('Box')).toBe('None');
  app.click(app.at(RED.pose.position));
  await expect.poll(() => app.figure('Box')).toBe('Red');
  expect(app.position()).toEqual(RED_AT);
  app.click(app.at(OPEN_FLOOR));
  await expect.poll(() => app.figure('Box')).toBe('None');
});

it('moves a dragged box across its level by where the camera casts the drag, and undoes the move', async () => {
  const app = await mount();
  app.click(app.at(RED.pose.position));
  await expect.poll(() => app.figure('Box')).toBe('Red');
  // Pressed on the box clear of its axis handles, which would take the drag along their axis.
  const from = app.at(add(RED.pose.position, OFF_HANDLES));

  // What the kernel's pose descriptor does with the drag: the middle of the box's screen box and that point moved by
  // the drag, each cast onto the plane through the box level with the floor. The box moves by the difference.
  const vp = app.home();
  const rect = { x: 0, y: 0, width: vp.width, height: vp.height };
  const box = projectAabbToScreen(aabbOfPose(RED.pose), cameraViewProjection(HOME, vp.width / vp.height), rect)!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const moved = { x: middle.x + DRAG.x, y: middle.y + DRAG.y };
  const expected = add(RED.pose.position, sub(onLevel(vp, moved, RED.pose.position), onLevel(vp, middle, RED.pose.position)));

  app.drag(from, { x: from.x + DRAG.x, y: from.y + DRAG.y });
  await expect.poll(() => app.position()).not.toEqual(RED_AT);
  const [x, y, z] = app.position();
  expect(x).toBeCloseTo(expected.x, 1);
  expect(z).toBeCloseTo(expected.z, 1);
  // A move on the level keeps the height exactly.
  expect(y).toBe(RED.pose.position.y);

  await expect.poll(() => app.enabled('Undo')).toBe(true);
  app.press('Edit', 'Undo');
  await expect.poll(() => app.position()).toEqual(RED_AT);
});

it('drags a selected box up its Y axis by its handle, and undoes the move', async () => {
  const app = await mount();
  app.click(app.at(RED.pose.position));
  await expect.poll(() => app.figure('Box')).toBe('Red');
  // The handles as the axis move lays them out for the room at home: the middle of the Y arrow's shaft.
  const handle = axisHandles({ scene: createRoom(), viewport: app.home }, [ID.red], app.home()).find((h) => h.axis === 'y')!;
  const from = { x: (handle.from.x + handle.to.x) / 2, y: (handle.from.y + handle.to.y) / 2 };
  app.drag(from, { x: from.x, y: from.y - 40 });
  await expect.poll(() => app.position()).not.toEqual(RED_AT);
  const [x, y, z] = app.position();
  expect(y).toBeGreaterThan(RED.pose.position.y);
  // Along the axis only: the box keeps its place on the floor.
  expect(x).toBeCloseTo(RED.pose.position.x, 1);
  expect(z).toBeCloseTo(RED.pose.position.z, 1);

  await expect.poll(() => app.enabled('Undo')).toBe(true);
  app.press('Edit', 'Undo');
  await expect.poll(() => app.position()).toEqual(RED_AT);
});

it('turns the camera with the orbit tool, and moves no box', async () => {
  const app = await mount();
  app.click(app.at(RED.pose.position));
  await expect.poll(() => app.figure('Box')).toBe('Red');
  const camera = app.figure('Camera');

  app.press('Tools', 'Orbit');
  const from = app.at(OPEN_FLOOR);
  app.drag(from, { x: from.x + 100, y: from.y });
  await expect.poll(() => app.figure('Camera')).not.toBe(camera);
  // The camera is the app's state, not the document's: the box is where it was, and there is nothing to undo.
  expect(app.position()).toEqual(RED_AT);
  expect(app.enabled('Undo')).toBe(false);
});

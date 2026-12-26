import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { placedPagesOf, viewWorldToScreen, worldPoseOf, type View } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { lerpPoint } from '@weasel-js/geom';
import { isApplePlatform } from '@weasel-js/gestures';
import { ID, createFirstScene } from '../40-export/document';
import { OPENING, SceneMotion } from './SceneMotion';
import { openingView } from './opening';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

type At = { x: number; y: number };

/** Later's fill, in Stoat's first document. */
const LATER = '#fcbba1';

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

/** The first page of Stoat's first document, where it sits in the world. */
const FIRST_PAGE = placedPagesOf(createFirstScene())[0]!;

/** The view the example opened at on `canvas`: the first page fitted to its measured size. */
const openedOn = (canvas: HTMLCanvasElement): View => {
  const { width, height } = canvas.getBoundingClientRect();
  return openingView(FIRST_PAGE, { width, height }, OPENING);
};

/** The example, with readers for what it shows. Every control is found afresh on each use, in the toolbar or the
 *  list that holds it. */
function mount() {
  const app = render(<SceneMotion />);
  const bar = app.getByRole('toolbar', { name: 'Edit' });
  const list = app.getByRole('listbox', { name: 'Boxes' });
  const readout = app.getByRole('group', { name: 'Readout' });
  const button = (name: string) => within(bar).getByRole('button', { name }) as HTMLButtonElement;
  return {
    canvas: app.container.querySelector('canvas')!,
    /** A figure of the readout, as the x and y it shows. */
    figure: (label: 'Committed' | 'Shown') => within(readout).getByText(label).nextElementSibling!.textContent!
      .split(',').map(Number),
    rows: () => within(list).getAllByRole('option').map((row) => row.textContent),
    multiselectable: () => list.getAttribute('aria-multiselectable'),
    selected: () => within(list).getAllByRole('option', { selected: true }).map((row) => row.textContent),
    extend: (from: string) => {
      const row = within(list).getByRole('option', { name: from });
      row.focus();
      fireEvent.keyDown(row, { key: 'ArrowDown', shiftKey: true });
    },
    pick: (name: string) => fireEvent.click(within(list).getByRole('option', { name })),
    /** Whether a toolbar button runs: the kit marks one that refuses `disabled`, or `aria-disabled` with a reason. */
    enabled: (name: string) => {
      const b = within(bar).queryByRole('button', { name }) as HTMLButtonElement | null;
      return b !== null && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    },
    press: (name: string) => fireEvent.click(button(name)),
  };
}

it('eases a box in, shown away from the pose the document holds, until it lands there', async () => {
  const app = mount();
  const later = createFirstScene().get(ID.later)!.pose;
  app.pick('Later');
  // The document holds Later's pose from the start: only what is drawn rises into it.
  expect(app.figure('Committed')).toEqual([later.x, later.y]);
  await expect.poll(() => app.figure('Shown')[1]).toBeGreaterThan(later.y);
  expect(app.figure('Committed')).toEqual([later.x, later.y]);
  await expect.poll(() => app.figure('Shown'), { timeout: 5000 }).toEqual([later.x, later.y]);
});

it('commits a reflow at once and glides to it, and undoes it in one step', async () => {
  const app = mount();
  await expect.poll(() => app.enabled('Add box')).toBe(true);
  app.press('Add box');
  app.press('Add box');
  app.pick('Box 1');
  await expect.poll(() => app.figure('Shown'), { timeout: 5000 }).toEqual(app.figure('Committed'));
  const before = app.figure('Committed');

  // A third box: the lane spaces three, so Box 1's slot moves. The document holds the new slot at once.
  app.press('Add box');
  const after = app.figure('Committed');
  expect(after).not.toEqual(before);
  await expect.poll(() => app.figure('Shown'), { timeout: 5000 }).toEqual(after);

  // One undo takes the box away and puts Box 1's slot back in the document, and what is drawn glides home.
  app.press('Undo');
  expect(app.rows()).not.toContain('Box 3');
  expect(app.figure('Committed')).toEqual(before);
  await expect.poll(() => app.figure('Shown'), { timeout: 5000 }).toEqual(before);
});

it('eases the camera to a box picked in the list', async () => {
  const app = mount();
  const later = worldPoseOf(createFirstScene(), ID.later, 'document')!;
  const rect = app.canvas.getBoundingClientRect();
  const middle = { x: rect.width / 2, y: rect.height / 2 };
  // As the view opens, Later is drawn well right of the canvas's middle.
  const center = { x: later.x + later.width / 2, y: later.y + later.height / 2 };
  const view = openedOn(app.canvas);
  expect(viewWorldToScreen(view, center).x).toBeGreaterThan(middle.x + later.width);

  app.pick('Later');
  // The camera ends centered on Later at the zoom it had. 25 world units below the middle is inside Later, clear of
  // its label.
  const below = { x: middle.x, y: middle.y + 25 * view.scale.y };
  await expect.poll(() => colorAt(app.canvas, below), { timeout: 5000 }).toBe(LATER);
});

it('reads as a multi-select list, and marks every box a marquee selects', async () => {
  const app = mount();
  const later = worldPoseOf(createFirstScene(), ID.later, 'document')!;
  const view = openedOn(app.canvas);
  const at = (x: number, y: number) => viewWorldToScreen(view, { x, y });
  // Later lands last. Just inside its top edge there is none of its fill until it has.
  await expect.poll(() => colorAt(app.canvas, at(later.x + 15, later.y + 4)), { timeout: 5000 }).toBe(LATER);

  const rect = app.canvas.getBoundingClientRect();
  const from = at(-12, -12);
  const to = at(later.x + later.width + 10, later.y + later.height + 10);
  const send = (type: string, p: At) => app.canvas.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + p.x, clientY: rect.top + p.y,
  }));
  send('pointerdown', from);
  for (let i = 1; i <= 10; i++) send('pointermove', lerpPoint(from, to, i / 10));
  send('pointerup', to);
  await expect.poll(app.selected).toEqual(expect.arrayContaining(['Start', 'Later']));
  expect(app.multiselectable()).toBe('true');

  // A pick is still one box, and Shift with an arrow key takes in the next row.
  app.pick('Start');
  await expect.poll(app.selected).toEqual(['Start']);
  app.extend('Start');
  await expect.poll(app.selected).toHaveLength(2);
});

it('keeps the canvas and the list inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<SceneMotion />, 'Resize list');
});

it('opens on the whole first page in a 320-pixel frame', async () => {
  const app = render(<div style={{ width: 320, height: 640 }}><SceneMotion /></div>);
  const canvas = app.container.querySelector('canvas')!;
  await expect.poll(() => canvas.getBoundingClientRect().width).toBeGreaterThan(0);
  /** The first page's corners where the opening view for the canvas's size puts them, with the canvas's size. */
  const placed = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const view = openingView(FIRST_PAGE, { width, height }, OPENING);
    const corners = [
      viewWorldToScreen(view, { x: FIRST_PAGE.x, y: FIRST_PAGE.y }),
      viewWorldToScreen(view, { x: FIRST_PAGE.x + FIRST_PAGE.width, y: FIRST_PAGE.y + FIRST_PAGE.height }),
    ];
    return { width, height, view, corners };
  };
  // The page is painted where that view puts it once the frame has settled: white just inside both of its corners,
  // where nothing else lies.
  const inside = (at: At, dx: number, dy: number) => colorAt(canvas, { x: at.x + dx, y: at.y + dy });
  await expect.poll(() => {
    const { corners: [a, b] } = placed();
    return [inside(a!, 2, 2), inside(b!, -2, -2)];
  }, { timeout: 5000 }).toEqual(['#ffffff', '#ffffff']);
  const { width, height, view, corners } = placed();
  expect(view.scale.x).toBeLessThan(0.9);
  for (const corner of corners) {
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.x).toBeLessThanOrEqual(width);
    expect(corner.y).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeLessThanOrEqual(height);
  }
});

it('keeps the row at the canvas\'s height however many boxes the list holds, and scrolls the list', async () => {
  const app = mount();
  const body = app.canvas.closest<HTMLElement>('.scene-motion-body')!;
  const list = body.querySelector<HTMLElement>('.scene-motion-list')!;
  await expect.poll(() => app.enabled('Add box')).toBe(true);
  const rowHeight = body.getBoundingClientRect().height;
  // Select every box and duplicate the selection until the list's natural height is far past the canvas's.
  const mod = isApplePlatform() ? 'metaKey' : 'ctrlKey';
  const chord = (key: string) => fireEvent.keyDown(app.canvas, { key, code: `Key${key.toUpperCase()}`, [mod]: true });
  for (let i = 0; i < 6 && app.rows().length < 16; i++) {
    const before = app.rows().length;
    chord('a');
    chord('d');
    await expect.poll(() => app.rows().length).toBeGreaterThan(before);
  }
  expect(app.rows().length).toBeGreaterThanOrEqual(16);
  await expect.poll(() => list.scrollHeight).toBeGreaterThan(list.clientHeight);
  expect(body.getBoundingClientRect().height).toBeCloseTo(rowHeight, 0);
  const readout = document.querySelector<HTMLElement>('.scene-motion-readout')!;
  // The readout sits right under the row, still inside the window.
  expect(readout.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
});

import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { viewWorldToScreen, worldPoseOf } from '@weasel-js/core';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { lerpPoint } from '@weasel-js/geom';
import { ID, createFirstScene } from '../40-export/document';
import { START_VIEW, SceneMotion } from './SceneMotion';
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
  expect(viewWorldToScreen(START_VIEW, center).x).toBeGreaterThan(middle.x + later.width);

  app.pick('Later');
  // The camera ends centered on Later at the zoom it had. 25 world units below the middle is inside Later, clear of
  // its label.
  const below = { x: middle.x, y: middle.y + 25 * START_VIEW.scale.y };
  await expect.poll(() => colorAt(app.canvas, below), { timeout: 5000 }).toBe(LATER);
});

it('reads as a multi-select list, and marks every box a marquee selects', async () => {
  const app = mount();
  const later = worldPoseOf(createFirstScene(), ID.later, 'document')!;
  const at = (x: number, y: number) => viewWorldToScreen(START_VIEW, { x, y });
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

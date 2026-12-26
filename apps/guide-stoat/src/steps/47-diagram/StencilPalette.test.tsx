import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from '../27-clipboard/stencils';

function mount() {
  const ingest = vi.fn(() => true);
  const view = render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const cells = screen.getAllByRole('gridcell');
  return { ingest, cells, view };
}

/** A finger's events: on a cell as it lands, and on the document after, where the carry hears it. */
const finger = (pointerId: number) => {
  const init = { button: 0, pointerId, pointerType: 'touch' };
  return {
    down: (cell: HTMLElement) => fireEvent.pointerDown(cell, { ...init, buttons: 1, clientX: 10, clientY: 10 }),
    move: (clientX: number) => fireEvent.pointerMove(document, { ...init, buttons: 1, clientX, clientY: 10 }),
    up: (clientX: number) => fireEvent.pointerUp(document, { ...init, buttons: 0, clientX, clientY: 10 }),
  };
};
const ghostFills = () => [...document.querySelectorAll('.stoat-stencil-ghost rect')].map((rect) => rect.getAttribute('fill'));

it('keeps a ghost for each finger carrying, and leaves one alone when another finger lifts', () => {
  const { cells } = mount();
  const [first, second] = [finger(1), finger(2)];
  first.down(cells[0]);
  first.move(80);
  expect(ghostFills()).toEqual([STENCILS[0].fill]);
  second.down(cells[1]);
  second.up(11);
  expect(ghostFills()).toEqual([STENCILS[0].fill]);
  second.down(cells[1]);
  second.move(90);
  expect(ghostFills()).toEqual([STENCILS[0].fill, STENCILS[1].fill]);
  first.up(80);
  expect(ghostFills()).toEqual([STENCILS[1].fill]);
  second.up(90);
  expect(ghostFills()).toEqual([]);
});

it('adds nothing with the release of a carry Escape canceled, and adds again on the next click', async () => {
  const { cells, ingest } = mount();
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.move(80);
  fireEvent.keyDown(cells[0], { key: 'Escape' });
  expect(ghostFills()).toEqual([]);
  // Held a while, then let go back on the row it left.
  await new Promise((done) => setTimeout(done, 20));
  mouse.up(10);
  fireEvent.click(cells[0]);
  expect(ingest).not.toHaveBeenCalled();
  await new Promise((done) => setTimeout(done, 0));
  fireEvent.click(cells[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

it.each([
  ['ltr', 'ArrowRight'],
  ['rtl', 'ArrowLeft'],
] as const)('steps to the next stencil with the arrow pointing along a %s strip', (dir, key) => {
  const { cells } = mount();
  // jsdom inherits no `direction`, so each cell is given it.
  for (const cell of cells) cell.style.direction = dir;
  cells[0].focus();
  fireEvent.keyDown(cells[0], { key });
  expect(document.activeElement).toBe(cells[1]);
});

it('lets go of the release an Escaped carry waits on when the palette unmounts', async () => {
  const swallow = vi.spyOn(window, 'addEventListener');
  const { cells, view } = mount();
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.move(80);
  fireEvent.keyDown(cells[0], { key: 'Escape' });
  view.unmount();
  swallow.mockClear();
  mouse.up(10);
  // No click suppression is armed on the window by a palette that is gone.
  expect(swallow.mock.calls.filter(([type]) => type === 'click')).toEqual([]);
  swallow.mockRestore();
});

it('adds nothing with the release of a carry the window losing focus canceled', async () => {
  const { cells, ingest } = mount();
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.move(80);
  fireEvent.blur(window);
  expect(ghostFills()).toEqual([]);
  mouse.up(10);
  fireEvent.click(cells[0]);
  expect(ingest).not.toHaveBeenCalled();
});

it('adds one box for a held Enter, however often it repeats', () => {
  const { cells, ingest } = mount();
  fireEvent.keyDown(cells[0], { key: 'Enter' });
  fireEvent.keyDown(cells[0], { key: 'Enter', repeat: true });
  expect(ingest).toHaveBeenCalledTimes(1);
});

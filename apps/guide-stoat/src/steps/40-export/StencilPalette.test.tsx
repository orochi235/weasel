import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from './stencils';

function mount() {
  const ingest = vi.fn(() => true);
  render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const cells = screen.getAllByRole('gridcell');
  return { ingest, cells };
}

it('steps the way the strip runs: under right-to-left text, Left goes to the next stencil', () => {
  const { cells } = mount();
  const last = STENCILS.length - 1;
  // jsdom inherits no `direction`, so each cell is given it.
  for (const cell of cells) cell.style.direction = 'rtl';
  cells[0].focus();
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement!, { key });
    return cells.indexOf(document.activeElement as HTMLElement);
  };
  expect(press('ArrowLeft')).toBe(1);
  expect(press('ArrowRight')).toBe(0);
  expect(press('End')).toBe(last);
  expect(press('Home')).toBe(0);
  for (const cell of cells) cell.style.direction = 'ltr';
  expect(press('ArrowRight')).toBe(1);
});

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

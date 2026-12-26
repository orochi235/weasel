import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from '../27-clipboard/stencils';

afterEach(cleanup);

function mount() {
  const ingest = vi.fn(() => true);
  render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const cells = screen.getAllByRole('gridcell');
  return { ingest, cells };
}

/** A finger's events: on a cell as it lands, and on the document after, where the carry hears it. */
const finger = (pointerId: number) => {
  const init = { button: 0, pointerId, pointerType: 'touch', isPrimary: pointerId === 1 };
  return {
    down: (cell: HTMLElement) => fireEvent.pointerDown(cell, { ...init, buttons: 1, clientX: 10, clientY: 10 }),
    move: (clientX: number) => fireEvent.pointerMove(document, { ...init, buttons: 1, clientX, clientY: 10 }),
    up: (clientX: number) => fireEvent.pointerUp(document, { ...init, buttons: 0, clientX, clientY: 10 }),
  };
};
const ghostFills = () => [...document.querySelectorAll('.stoat-stencil-ghost rect')].map((rect) => rect.getAttribute('fill'));

/** Gives each cell a 100 by 40 box at the client origin, which jsdom lays out as nothing. */
function laidOut(cells: HTMLElement[]) {
  for (const cell of cells) cell.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
}
/** The click a browser raises after a pointer's release, which counts the press. */
const pointerClick = (cell: HTMLElement) => fireEvent.click(cell, { detail: 1 });

it('is one row of a cell for each stencil, the way the strip is drawn and the arrows move', () => {
  mount();
  const rows = within(screen.getByRole('grid', { name: 'Stencils' })).getAllByRole('row');
  expect(rows).toHaveLength(1);
  expect(within(rows[0]).getAllByRole('gridcell').map((cell) => cell.textContent))
    .toEqual(STENCILS.map((stencil) => stencil.label));
});

it('steps the way the strip runs: under right-to-left text, Left goes to the next stencil', () => {
  const { cells } = mount();
  const last = STENCILS.length - 1;
  // jsdom inherits no `direction`, so each cell is given it.
  for (const cell of cells) cell.style.direction = 'rtl';
  cells[1].focus();
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement!, { key });
    return cells.indexOf(document.activeElement as HTMLElement);
  };
  expect(press('ArrowRight')).toBe(0);
  expect(press('ArrowLeft')).toBe(1);
  expect(press('End')).toBe(last);
  expect(press('Home')).toBe(0);
  for (const cell of cells) cell.style.direction = 'ltr';
  expect(press('ArrowRight')).toBe(1);
});

it('keeps a ghost for each finger carrying, and leaves one alone when another finger lifts', () => {
  const { cells } = mount();
  const [first, second] = [finger(1), finger(2)];
  first.down(cells[0]);
  first.move(80);
  expect(ghostFills()).toEqual([STENCILS[0].fill]);
  second.down(cells[1]);
  second.move(90);
  expect(ghostFills()).toEqual([STENCILS[0].fill, STENCILS[1].fill]);
  first.up(80);
  expect(ghostFills()).toEqual([STENCILS[1].fill]);
  second.up(90);
  expect(ghostFills()).toEqual([]);
});

it('adds a box for a press let go on its cell, and none for the click the browser raises after', () => {
  const { cells, ingest } = mount();
  laidOut(cells);
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.up(12);
  pointerClick(cells[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('adds nothing for a press let go just off its cell', () => {
  const { cells, ingest } = mount();
  laidOut(cells);
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.up(101);
  // Captured, the release's click still lands on the cell.
  pointerClick(cells[0]);
  expect(ingest).not.toHaveBeenCalled();
});

it('adds a box for a click no pointer made', () => {
  const { cells, ingest } = mount();
  fireEvent.click(cells[1]);
  expect(ingest).toHaveBeenCalledWith([expect.objectContaining({ text: STENCILS[1].id })]);
});

it.each<[string, (cell: HTMLElement) => void]>([
  ['Escape', (cell) => fireEvent.keyDown(cell, { key: 'Escape' })],
  ['the window losing focus', () => fireEvent.blur(window)],
])('adds nothing with the release of a carry %s canceled, and adds again on the next tap', (_, cancel) => {
  const { cells, ingest } = mount();
  laidOut(cells);
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.move(80);
  cancel(cells[0]);
  expect(ghostFills()).toEqual([]);
  // Let go back on the cell it left.
  mouse.up(10);
  pointerClick(cells[0]);
  expect(ingest).not.toHaveBeenCalled();
  mouse.down(cells[0]);
  mouse.up(10);
  pointerClick(cells[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

it("leaves nothing listening once a canceled carry's palette is gone", () => {
  const { cells, ingest } = mount();
  laidOut(cells);
  const mouse = finger(1);
  mouse.down(cells[0]);
  mouse.move(80);
  fireEvent.keyDown(cells[0], { key: 'Escape' });
  cleanup();
  mouse.up(10);
  expect(ingest).not.toHaveBeenCalled();
  // A click on anything after is its own.
  const other = document.body.appendChild(document.createElement('button'));
  const heard = vi.fn();
  other.addEventListener('click', heard);
  fireEvent.click(other, { detail: 1 });
  expect(heard).toHaveBeenCalledTimes(1);
  other.remove();
});

it('adds the tap of a still finger on Note while a carry of Risk ends', () => {
  const { cells, ingest } = mount();
  laidOut(cells);
  const [first, second] = [finger(1), finger(2)];
  first.down(cells[0]);
  second.down(cells[2]);
  second.move(300);
  second.up(300);
  first.up(10);
  pointerClick(cells[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
  expect(ingest).toHaveBeenCalledWith([expect.objectContaining({ text: STENCILS[0].id })]);
});

it('adds one box for a held Enter or Space, not one for each repeat', () => {
  const { cells, ingest } = mount();
  cells[0].focus();
  for (const key of ['Enter', ' ']) {
    fireEvent.keyDown(cells[0], { key });
    fireEvent.keyDown(cells[0], { key, repeat: true });
    fireEvent.keyDown(cells[0], { key, repeat: true });
  }
  expect(ingest).toHaveBeenCalledTimes(2);
});

it('starts no search with a letter it hands back to the page', () => {
  const { cells } = mount();
  cells[0].focus();
  fireEvent.keyDown(cells[0], { key: 'x' });
  fireEvent.keyDown(cells[0], { key: 'r' });
  expect(document.activeElement).toBe(cells[2]);
});

it('activates on a Space just after a letter it handed back to the page', () => {
  const { cells, ingest } = mount();
  cells[0].focus();
  fireEvent.keyDown(cells[0], { key: 'x' });
  fireEvent.keyDown(cells[0], { key: ' ' });
  expect(ingest).toHaveBeenCalledWith([expect.objectContaining({ text: STENCILS[0].id })]);
});

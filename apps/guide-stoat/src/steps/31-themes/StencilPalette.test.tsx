import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';

afterEach(cleanup);

// Each cell is 100 px wide on one line, Note first: [0, 100), [100, 200), [200, 300), all 20 px tall.
const ORDER = ['Note', 'Step', 'Risk'];

function palette() {
  const ingest = vi.fn();
  const view = render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const cell = (name: string) => view.getByRole('gridcell', { name });
  for (const [i, name] of ORDER.entries()) {
    const left = i * 100;
    cell(name).getBoundingClientRect = () => (
      { left, right: left + 100, top: 0, bottom: 20, x: left, y: 0, width: 100, height: 20, toJSON: () => ({}) }
    );
  }
  const at = (pointerId: number, x: number, buttons = 1, pointerType = 'touch') => (
    { pointerId, pointerType, isPrimary: pointerId === 1, button: 0, buttons, clientX: x, clientY: 10 }
  );
  return {
    view, ingest, cell,
    press: (name: string, id: number, x = 10, type = 'touch') => fireEvent.pointerDown(cell(name), at(id, x, 1, type)),
    move: (id: number, x: number, type = 'touch') => fireEvent.pointerMove(document, at(id, x, 1, type)),
    release: (id: number, x: number, type = 'touch') => fireEvent.pointerUp(document, at(id, x, 0, type)),
    // The click a browser raises for a pointer's press and release: `detail` counts the clicks.
    pointerClick: (name: string) => fireEvent.click(cell(name), { detail: 1 }),
    ghosts: () => document.querySelectorAll('.stoat-stencil-ghost').length,
    added: () => ingest.mock.calls.map(([items]) => (items as { text: string }[])[0].text),
  };
}

it("keeps one finger's ghost when another finger's carry ends", () => {
  const { press, move, release, ghosts } = palette();
  press('Note', 1);
  move(1, 200);
  expect(ghosts()).toBe(1);
  press('Risk', 2, 210);
  move(2, 400);
  expect(ghosts()).toBe(2);
  release(2, 400);
  expect(ghosts()).toBe(1);
  release(1, 200);
  expect(ghosts()).toBe(0);
});

it('adds one box for a press let go on its own cell, and ignores the click the browser raises after', () => {
  const { press, release, pointerClick, ingest } = palette();
  press('Note', 1);
  release(1, 12);
  pointerClick('Note');
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('adds nothing for a press let go just off its cell, though the captured click lands on it', () => {
  const { press, release, pointerClick, ingest } = palette();
  press('Note', 1, 99);
  release(1, 101);
  pointerClick('Note');
  expect(ingest).not.toHaveBeenCalled();
});

it('adds nothing when a carry canceled with Escape is let go over its own cell', () => {
  const { press, move, release, pointerClick, ingest, ghosts } = palette();
  press('Note', 1);
  move(1, 200);
  move(1, 10);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(ghosts()).toBe(0);
  release(1, 10);
  pointerClick('Note');
  expect(ingest).not.toHaveBeenCalled();
  // The next press is a click again.
  press('Note', 1);
  release(1, 10);
  pointerClick('Note');
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('adds nothing when the window loses focus mid-press and the pointer is let go on the cell', () => {
  const { press, release, pointerClick, ingest } = palette();
  press('Note', 1);
  fireEvent.blur(window);
  release(1, 10);
  pointerClick('Note');
  expect(ingest).not.toHaveBeenCalled();
});

it('leaves nothing listening when it unmounts after Escape', () => {
  const { view, press, release, ingest } = palette();
  press('Note', 1);
  fireEvent.keyDown(document, { key: 'Escape' });
  view.unmount();
  const armed = vi.spyOn(window, 'addEventListener');
  release(1, 10);
  // No session outlived the palette to arm a click swallower on its release.
  expect(armed).not.toHaveBeenCalled();
  expect(ingest).not.toHaveBeenCalled();
  armed.mockRestore();
});

it("still adds a held mouse press's box when a touch carry of another stencil ends first", () => {
  const { press, move, release, pointerClick, added } = palette();
  press('Note', 1, 10, 'mouse');
  press('Risk', 2, 210);
  move(2, 400);
  release(2, 400);
  release(1, 10, 'mouse');
  pointerClick('Note');
  expect(added()).toEqual(['note']);
});

it('answers a click no pointer raised, as assistive tech sends', () => {
  const { cell, added } = palette();
  cell('Step').click();
  expect(added()).toEqual(['step']);
});

it('is one row of three cells', () => {
  const { view } = palette();
  const rows = view.getAllByRole('row');
  expect(rows).toHaveLength(1);
  expect(rows[0].querySelectorAll('[role="gridcell"]')).toHaveLength(3);
});

it('moves Left toward the start of the strip in left-to-right, and toward its end in right-to-left', () => {
  const { cell } = palette();
  cell('Step').focus();
  fireEvent.keyDown(cell('Step'), { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(cell('Note'));
  // jsdom inherits no `direction`, so each cell is given it.
  for (const name of ORDER) cell(name).style.direction = 'rtl';
  fireEvent.keyDown(cell('Note'), { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(cell('Step'));
});

it('adds one box for a held Space, however often it repeats', () => {
  const { cell, ingest } = palette();
  cell('Note').focus();
  fireEvent.keyDown(cell('Note'), { key: ' ' });
  const repeat = fireEvent.keyDown(cell('Note'), { key: ' ', repeat: true });
  fireEvent.keyDown(cell('Note'), { key: ' ', repeat: true });
  expect(ingest).toHaveBeenCalledTimes(1);
  // The repeat is still the palette's, so the page does not scroll.
  expect(repeat).toBe(false);
});

it('starts no search with a letter it hands back to the page', () => {
  const { cell } = palette();
  cell('Note').focus();
  fireEvent.keyDown(cell('Note'), { key: 'x' });
  fireEvent.keyDown(cell('Note'), { key: 'r' });
  expect(document.activeElement).toBe(cell('Risk'));
});

it('activates on a Space just after a letter it handed back to the page', () => {
  const { cell, added } = palette();
  cell('Note').focus();
  fireEvent.keyDown(cell('Note'), { key: 'x' });
  fireEvent.keyDown(cell('Note'), { key: ' ' });
  expect(added()).toEqual(['note']);
});

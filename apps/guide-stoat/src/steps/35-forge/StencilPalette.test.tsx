import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';

afterEach(cleanup);

function palette() {
  const ingest = vi.fn();
  const view = render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const at = (pointerId: number, x: number, buttons = 1) => (
    { pointerId, pointerType: 'touch', isPrimary: pointerId === 1, button: 0, buttons, clientX: x, clientY: 10 }
  );
  const cell = (name: string) => view.getByRole('gridcell', { name });
  return {
    ingest, cell, unmount: view.unmount,
    press: (name: string, id: number) => fireEvent.pointerDown(cell(name), at(id, 10)),
    move: (id: number, x: number) => fireEvent.pointerMove(document, at(id, x)),
    release: (id: number, x: number) => fireEvent.pointerUp(document, at(id, x, 0)),
    ghosts: () => document.querySelectorAll('.stoat-stencil-ghost').length,
  };
}

it("keeps one finger's ghost when another finger's carry ends", () => {
  const { press, move, release, ghosts } = palette();
  press('Note', 1);
  move(1, 200);
  expect(ghosts()).toBe(1);
  press('Risk', 2);
  move(2, 300);
  expect(ghosts()).toBe(2);
  release(2, 300);
  expect(ghosts()).toBe(1);
  release(1, 200);
  expect(ghosts()).toBe(0);
});

it.each([
  ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
  ['the window losing focus', () => fireEvent.blur(window)],
])('adds nothing when a carry canceled by %s is let go over its own row', (_how, cancel) => {
  const { press, move, release, cell, ingest, ghosts } = palette();
  press('Note', 1);
  move(1, 200);
  move(1, 10);
  cancel();
  expect(ghosts()).toBe(0);
  release(1, 10);
  // The click a browser raises for a press and a release on one element.
  fireEvent.click(cell('Note'));
  expect(ingest).not.toHaveBeenCalled();
  // The next press is a click again.
  press('Note', 1);
  release(1, 10);
  fireEvent.click(cell('Note'));
  expect(ingest).toHaveBeenCalledTimes(1);
});

it.each([
  ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
  ['the window losing focus', () => fireEvent.blur(window)],
])('leaves no document listener behind when it unmounts after a carry canceled by %s', (_how, cancel) => {
  const added = vi.spyOn(document, 'addEventListener');
  const removed = vi.spyOn(document, 'removeEventListener');
  const listeners = (spy: typeof added) => spy.mock.calls.filter(([type]) => type === 'pointerup').map(([, fn]) => fn);
  try {
    const { press, move, unmount } = palette();
    press('Note', 1);
    move(1, 200);
    cancel();
    // The pointer is still down: its release came up over another window, and this document never hears it.
    unmount();
    const gone = new Set(listeners(removed));
    expect(listeners(added).filter((fn) => !gone.has(fn))).toEqual([]);
  } finally {
    added.mockRestore();
    removed.mockRestore();
  }
});

it.each(['Enter', ' '])('adds one stencil for one press of %j held through its repeats', (key) => {
  const { cell, ingest } = palette();
  fireEvent.keyDown(cell('Note'), { key });
  fireEvent.keyDown(cell('Note'), { key, repeat: true });
  fireEvent.keyDown(cell('Note'), { key, repeat: true });
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('steps the way the strip runs: under right-to-left text, Left goes to the next stencil', () => {
  const { cell } = palette();
  const cells = ['Note', 'Step', 'Risk'].map(cell);
  // jsdom inherits no `direction`, so each cell is given it.
  for (const el of cells) el.style.direction = 'rtl';
  cells[0].focus();
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement!, { key });
    return cells.indexOf(document.activeElement as HTMLElement);
  };
  expect(press('ArrowLeft')).toBe(1);
  expect(press('ArrowRight')).toBe(0);
  for (const el of cells) el.style.direction = 'ltr';
  expect(press('ArrowRight')).toBe(1);
});

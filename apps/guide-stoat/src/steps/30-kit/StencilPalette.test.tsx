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
    ingest, cell,
    press: (name: string, id: number) => fireEvent.pointerDown(cell(name), at(id, 10)),
    move: (id: number, x: number) => fireEvent.pointerMove(document, at(id, x)),
    release: (id: number, x: number) => fireEvent.pointerUp(document, at(id, x, 0)),
    ghosts: () => document.querySelectorAll('.stoat-stencil-ghost').length,
  };
}

it('moves by the arrow that points along the strip, in either direction of text', () => {
  const { cell } = palette();
  const cells = ['Note', 'Step', 'Risk'].map(cell);
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement!, { key });
    return document.activeElement!.textContent;
  };
  // jsdom inherits no `direction`, so each cell is given it.
  for (const el of cells) el.style.direction = 'rtl';
  cells[1].focus();
  expect(press('ArrowLeft')).toBe('Risk');
  expect(press('ArrowRight')).toBe('Step');
  for (const el of cells) el.style.direction = 'ltr';
  expect(press('ArrowLeft')).toBe('Note');
  expect(press('ArrowRight')).toBe('Step');
});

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

it("lets a held finger's tap through after another finger's carry ends", () => {
  const { press, move, release, cell, ingest } = palette();
  press('Note', 1);
  press('Risk', 2);
  move(2, 300);
  release(2, 300);
  release(1, 10);
  fireEvent(cell('Note'), new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 1 }));
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('stops watching for the release of a canceled carry when the palette unmounts', () => {
  const { press, move, release } = palette();
  press('Note', 1);
  move(1, 200);
  fireEvent.blur(window);
  cleanup();
  // Were the watcher still open, this release would arm a swallow and eat the next click anywhere.
  release(1, 10);
  const other = document.body.appendChild(document.createElement('button'));
  const heard = vi.fn();
  other.addEventListener('click', heard);
  fireEvent(other, new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 1 }));
  expect(heard).toHaveBeenCalledTimes(1);
  other.remove();
});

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

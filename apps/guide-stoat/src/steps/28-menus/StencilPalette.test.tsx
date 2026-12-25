import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';

afterEach(cleanup);

function palette() {
  const view = render(<StencilPalette canvas={{ ingest: vi.fn() } as unknown as SceneCanvasApi} />);
  const at = (pointerId: number, x: number, buttons = 1) => (
    { pointerId, pointerType: 'touch', isPrimary: pointerId === 1, button: 0, buttons, clientX: x, clientY: 10 }
  );
  return {
    press: (name: string, id: number) => fireEvent.pointerDown(view.getByRole('button', { name }), at(id, 10)),
    move: (id: number, x: number) => fireEvent.pointerMove(document, at(id, x)),
    release: (id: number, x: number) => fireEvent.pointerUp(document, at(id, x, 0)),
    cancel: (id: number) => fireEvent.pointerCancel(document, at(id, 10, 0)),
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

it("keeps one finger's ghost when another finger's carry is canceled, or is only a tap", () => {
  const { press, move, release, cancel, ghosts } = palette();
  press('Note', 1);
  move(1, 200);
  press('Risk', 2);
  release(2, 10);
  expect(ghosts()).toBe(1);
  press('Step', 3);
  move(3, 300);
  cancel(3);
  expect(ghosts()).toBe(1);
  move(1, 220);
  expect(ghosts()).toBe(1);
});

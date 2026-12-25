import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from './stencils';

function mount() {
  const ingest = vi.fn(() => true);
  render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const buttons = STENCILS.map((stencil) => screen.getByRole('button', { name: stencil.label }));
  return { ingest, buttons };
}

/** A finger's events: on a button as it lands, and on the document after, where the carry hears it. */
const finger = (pointerId: number, pointerType = 'touch') => {
  const init = { button: 0, pointerId, pointerType };
  return {
    down: (button: HTMLElement) => fireEvent.pointerDown(button, { ...init, buttons: 1, clientX: 10, clientY: 10 }),
    move: (clientX: number) => fireEvent.pointerMove(document, { ...init, buttons: 1, clientX, clientY: 10 }),
    up: (clientX: number) => fireEvent.pointerUp(document, { ...init, buttons: 0, clientX, clientY: 10 }),
  };
};
const ghostFills = () => [...document.querySelectorAll('.stoat-stencil-ghost rect')].map((rect) => rect.getAttribute('fill'));

it('keeps a ghost for each finger carrying, and leaves one alone when another finger lifts', () => {
  const { buttons } = mount();
  const [first, second] = [finger(1), finger(2)];
  first.down(buttons[0]);
  first.move(80);
  expect(ghostFills()).toEqual([STENCILS[0].fill]);
  second.down(buttons[1]);
  second.up(11);
  expect(ghostFills()).toEqual([STENCILS[0].fill]);
  second.down(buttons[1]);
  second.move(90);
  expect(ghostFills()).toEqual([STENCILS[0].fill, STENCILS[1].fill]);
  first.up(80);
  expect(ghostFills()).toEqual([STENCILS[1].fill]);
  second.up(90);
  expect(ghostFills()).toEqual([]);
});

it('adds nothing with the release of a carry Escape canceled, and adds again on the next click', async () => {
  const { buttons, ingest } = mount();
  const mouse = finger(1, 'mouse');
  mouse.down(buttons[0]);
  mouse.move(80);
  fireEvent.keyDown(buttons[0], { key: 'Escape' });
  expect(ghostFills()).toEqual([]);
  // Held a while, then let go back on the button it left.
  await new Promise((done) => setTimeout(done, 20));
  mouse.up(10);
  fireEvent.click(buttons[0]);
  expect(ingest).not.toHaveBeenCalled();
  await new Promise((done) => setTimeout(done, 0));
  fireEvent.click(buttons[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

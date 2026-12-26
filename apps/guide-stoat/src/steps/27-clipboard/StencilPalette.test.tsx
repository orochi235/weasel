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

/** Gives each button a 100 by 40 box at the client origin, which jsdom lays out as nothing. */
function laidOut(buttons: HTMLElement[]) {
  for (const button of buttons) button.getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
}
/** The click a browser raises after a pointer's release, which counts the press. */
const pointerClick = (button: HTMLElement) => fireEvent.click(button, { detail: 1 });

it('adds a box for a press let go on its button, and none for the click the browser raises after', () => {
  const { buttons, ingest } = mount();
  laidOut(buttons);
  const mouse = finger(1, 'mouse');
  mouse.down(buttons[0]);
  mouse.up(12);
  pointerClick(buttons[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('adds nothing for a press let go just off its button', () => {
  const { buttons, ingest } = mount();
  laidOut(buttons);
  const mouse = finger(1, 'mouse');
  mouse.down(buttons[0]);
  mouse.up(101);
  pointerClick(buttons[0]);
  expect(ingest).not.toHaveBeenCalled();
});

it('adds a box for a click no pointer made, as Enter and Space raise', () => {
  const { buttons, ingest } = mount();
  fireEvent.click(buttons[1]);
  expect(ingest).toHaveBeenCalledWith([expect.objectContaining({ text: STENCILS[1].id })]);
});

it.each<[string, (button: HTMLElement) => void]>([
  ['Escape', (button) => fireEvent.keyDown(button, { key: 'Escape' })],
  ['the window losing focus', () => fireEvent.blur(window)],
])('adds nothing with the release of a carry %s canceled, and adds again on the next tap', (_, cancel) => {
  const { buttons, ingest } = mount();
  laidOut(buttons);
  const mouse = finger(1, 'mouse');
  mouse.down(buttons[0]);
  mouse.move(80);
  cancel(buttons[0]);
  expect(ghostFills()).toEqual([]);
  // Let go back on the button it left.
  mouse.up(10);
  pointerClick(buttons[0]);
  expect(ingest).not.toHaveBeenCalled();
  mouse.down(buttons[0]);
  mouse.up(10);
  pointerClick(buttons[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
});

it('adds the tap of a still finger while another finger carries and lets go', () => {
  const { buttons, ingest } = mount();
  laidOut(buttons);
  const [first, second] = [finger(1), finger(2)];
  first.down(buttons[0]);
  second.down(buttons[2]);
  second.move(300);
  second.up(300);
  first.up(10);
  pointerClick(buttons[0]);
  expect(ingest).toHaveBeenCalledTimes(1);
  expect(ingest).toHaveBeenCalledWith([expect.objectContaining({ text: STENCILS[0].id })]);
});

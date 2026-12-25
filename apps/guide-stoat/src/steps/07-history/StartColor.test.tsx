import { expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Stoat } from './Stoat';

/** Stoat, its color slider's track 600px wide. */
function mount() {
  render(<Stoat />);
  const thumb = screen.getByRole('slider', { name: /Start's color/ });
  thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 600, 24);
  const history = () => within(screen.getByRole('listbox', { name: 'History' })).getAllByRole('option').map((row) => row.textContent);
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const drag = (from: number, to: number) => {
    fireEvent.pointerDown(thumb, { clientX: from, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
  };
  return { thumb, history, press, drag };
}

it('says a gradient is outside the palette, and steps from it to the first color', () => {
  const { thumb, press } = mount();
  press('Recolor');
  expect(thumb).toHaveAttribute('aria-valuenow', '-1');
  expect(thumb).toHaveAttribute('aria-valuetext', 'Outside the palette');
  fireEvent.keyDown(thumb, { key: 'Home' });
  fireEvent.keyDown(thumb, { key: 'ArrowRight' });
  expect(thumb).toHaveAttribute('aria-valuetext', '#9ecae1');
});

it('gives the gradient back when a drag from it is canceled, and keeps no entry', () => {
  const { thumb, history, press, drag } = mount();
  press('Recolor');
  drag(0, 400);
  expect(thumb).toHaveAttribute('aria-valuenow', '3');
  expect(thumb).toHaveAttribute('aria-valuemin', '-1');
  expect(history()).toEqual(['Earliest retained state', 'Recolor', 'Color']);
  fireEvent.keyDown(thumb, { key: 'Escape' });
  expect(thumb).toHaveAttribute('aria-valuetext', 'Outside the palette');
  expect(history()).toEqual(['Earliest retained state', 'Recolor']);
});

it('stops a drag when Start is locked partway through it', () => {
  const { thumb, history, press, drag } = mount();
  drag(0, 240);
  press('Lock start');
  expect(thumb).toHaveAttribute('aria-disabled', 'true');
  fireEvent.pointerMove(document, { clientX: 480, clientY: 12, pointerId: 1 });
  fireEvent.pointerUp(document, { clientX: 480, clientY: 12, pointerId: 1 });
  expect(thumb).toHaveAttribute('aria-valuenow', '2');
  expect(history()).toEqual(['Earliest retained state', 'Color', 'Lock']);
});

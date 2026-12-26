import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

const disk = vi.hoisted(() => ({ file: null as Blob | null }));
vi.mock('@weasel-js/storage', () => ({
  downloadBlob: (blob: Blob) => { disk.file = blob; },
  pickFile: async () => null,
}));

afterEach(() => {
  cleanup();
  disk.file = null;
});

it.each([['a release', '0'], ['a cancel', '-1']])('keeps the color slider\'s scale through a drag, until %s', (end, after) => {
  const view = render(<Stoat />);
  // Recolor hands Start the gradient, which is outside the palette.
  fireEvent.click(view.getByRole('menuitem', { name: 'Edit' }));
  fireEvent.click(within(document.body).getByRole('menuitem', { name: /Recolor/ }));
  const thumb = view.getByRole('slider', { name: /Start's color/ });
  thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 600, 24);
  expect(thumb).toHaveAttribute('aria-valuemin', '-1');
  fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
  fireEvent.pointerMove(document, { clientX: 110, clientY: 12 });
  expect(thumb).toHaveAttribute('aria-valuenow', '0');
  expect(thumb).toHaveAttribute('aria-valuetext', '#9ecae1');
  expect(thumb).toHaveAttribute('aria-valuemin', '-1');
  if (end === 'a release') fireEvent.pointerUp(document, { clientX: 110, clientY: 12 });
  else fireEvent.pointerCancel(document, { clientX: 110, clientY: 12 });
  expect(thumb).toHaveAttribute('aria-valuemin', after);
  expect(thumb).toHaveAttribute('aria-valuenow', after);
});

/** Stoat, its color slider 600px wide: Start's blue is the first of six stops, 120px apart. */
function withSlider() {
  const view = render(<Stoat />);
  const thumb = view.getByRole('slider', { name: /Start's color/ });
  thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 600, 24);
  return {
    view, thumb,
    press: (name: string) => fireEvent.click(view.getByRole('button', { name })),
    history: () => within(view.getByRole('listbox', { name: 'History' })).getAllByRole('option').map((row) => row.textContent),
    drag: (to: number) => {
      fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
      fireEvent.pointerMove(document, { clientX: to, clientY: 12 });
    },
  };
}

it('keeps a command run mid-drag as its own entry through a cancel', () => {
  const { thumb, press, history, drag } = withSlider();
  drag(240);
  press('Add box');
  fireEvent.keyDown(thumb, { key: 'Escape' });
  expect(history()).toEqual(['Earliest retained state', 'Add box']);
  expect(thumb).toHaveAttribute('aria-valuetext', '#9ecae1');
});

it('saves the stored fill mid-drag, not the preview, and the new color once released', async () => {
  const { press, drag } = withSlider();
  drag(240);
  press('Save');
  expect(await disk.file!.text()).not.toContain('#fcbba1');
  fireEvent.pointerUp(document, { clientX: 240, clientY: 12 });
  press('Save');
  expect(await disk.file!.text()).toContain('#fcbba1');
});

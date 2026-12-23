import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Stoat } from './Stoat';

afterEach(cleanup);

/** Stoat with Start filled by Done's gradient, which is outside the palette, and a color slider 600px wide. */
function withCustomFill() {
  const view = render(<Stoat />);
  const save = () => view.getByRole('button', { name: 'Save' });
  fireEvent.click(view.getByRole('menuitem', { name: 'Edit' }));
  fireEvent.click(within(document.body).getByRole('menuitem', { name: /Recolor/ }));
  const thumb = view.getByRole('slider', { name: /Start's color/ });
  const track = thumb.parentElement!;
  track.getBoundingClientRect = () => new DOMRect(0, 0, 600, 24);
  return { view, save, thumb };
}

it('keeps the color rail\'s scale, and holds Save, from the first preview to the release', () => {
  const { save, thumb } = withCustomFill();
  expect(thumb).toHaveAttribute('aria-valuemin', '-1');
  fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
  fireEvent.pointerMove(document, { clientX: 110, clientY: 12 });
  expect(thumb).toHaveAttribute('aria-valuenow', '0');
  expect(thumb).toHaveAttribute('aria-valuemin', '-1');
  expect(save()).toHaveAttribute('aria-disabled', 'true');
  fireEvent.pointerUp(document, { clientX: 110, clientY: 12 });
  expect(thumb).toHaveAttribute('aria-valuenow', '0');
  expect(thumb).toHaveAttribute('aria-valuemin', '0');
  expect(save()).not.toHaveAttribute('aria-disabled', 'true');
});

import { fireEvent, render, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Stoat } from './Stoat';

/** Stoat with Work selected, once Paint can run on it. */
async function open() {
  const view = render(<Stoat />);
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const row = (name: string) => within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name });
  const paint = view.getByRole('button', { name: 'Paint' });
  fireEvent.click(row('Work'));
  await expect.poll(() => paint.getAttribute('aria-disabled')).not.toBe('true');
  await expect.poll(() => (paint as HTMLButtonElement).disabled).toBe(false);
  const thumb = view.getByRole('slider', { name: /Start's color/ });
  thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 500, 24);
  return {
    paint: () => fireEvent.click(paint),
    /** Holds a drag of Start's color, past its first swatch. */
    hold: () => {
      fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
      fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
    },
    cancel: () => fireEvent.keyDown(document, { key: 'Escape' }),
    release: () => fireEvent.pointerUp(document, { clientX: 200, clientY: 12 }),
    entries: () => history.getAllByRole('option').map((option) => option.textContent),
    current: () => history.getByRole('option', { selected: true }).textContent,
    jump: (name: string) => fireEvent.click(history.getByRole('option', { name })),
  };
}

it.each(['canceled', 'committed'] as const)('keeps a Paint run during a color drag that is %s, as an entry of its own', async (end) => {
  const { paint, hold, cancel, release, entries } = await open();
  const before = entries();
  hold();
  paint();
  if (end === 'canceled') cancel();
  release();
  expect(entries()).toEqual([...before, 'Paint', ...(end === 'committed' ? ['Color'] : [])]);
});

it('jumps through the history while the color slider is held', async () => {
  const { paint, hold, cancel, current, jump, entries } = await open();
  paint();
  expect(current()).toBe('Paint');
  hold();
  jump('Earliest retained state');
  expect(current()).toBe('Earliest retained state');
  cancel();
  expect(entries()).toEqual(['Earliest retained state', 'Paint']);
});

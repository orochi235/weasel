import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function open() {
  const view = render(<Stoat />);
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  return { view, entries };
}

it.each(['canceled', 'committed'] as const)('keeps a layer hidden during a color drag that is %s, as an entry of its own', (end) => {
  const { view, entries } = open();
  const before = entries();
  const thumb = view.getByRole('slider', { name: /Start's color/ });
  thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 500, 24);
  const backdrop = () => view.getByRole('checkbox', { name: 'Show backdrop layer' }) as HTMLInputElement;
  fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, button: 0 });
  fireEvent.pointerMove(document, { clientX: 200, clientY: 12 });
  fireEvent.click(backdrop());
  if (end === 'canceled') fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.pointerUp(document, { clientX: 200, clientY: 12 });
  expect(backdrop().checked).toBe(false);
  expect(entries()).toEqual([...before, 'Visibility', ...(end === 'committed' ? ['Color'] : [])]);
});

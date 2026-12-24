import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

function open() {
  const view = render(<Stoat />);
  const history = within(view.getByRole('listbox', { name: 'History' }));
  const entries = () => history.getAllByRole('option').map((option) => option.textContent);
  return { view, entries };
}

it('logs the press that makes a canvas active in a production build', () => {
  vi.stubEnv('NODE_ENV', 'production');
  const { view } = open();
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  expect(log.children).toHaveLength(0);
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  fireEvent.pointerDown(overview, { button: 0, buttons: 1, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true });
  fireEvent.pointerUp(overview, { button: 0, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true });
  expect(log.textContent).toContain('clearSelection');
});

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

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ID } from './document';
import { Stoat } from './Stoat';

const held = vi.hoisted(() => ({ scene: null as null | ReturnType<typeof import('./document').createStoatScene> }));
vi.mock('./document', async (original) => {
  const real = await original<typeof import('./document')>();
  return { ...real, createStoatScene: () => (held.scene = real.createStoatScene()) };
});

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
});

/** Start's connection handle, 20 px off its right edge, at 100%. */
const HANDLE = { clientX: 180, clientY: 80 };

it.each<[string, PointerEventInit]>([
  ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }],
])('takes a %s-click on a connection handle, and links nothing', (_key, mods) => {
  const warn = vi.spyOn(console, 'warn');
  const view = render(<Stoat />);
  const canvas = view.container.querySelector('.stoat-stage canvas')!;
  fireEvent.click(view.getByRole('button', { name: '100%' }));
  act(() => held.scene!.setSelection([ID.start]));
  const nodes = held.scene!.nodes.size;
  const at = { ...HANDLE, ...mods, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true };
  fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
  fireEvent.pointerUp(canvas, { ...at, buttons: 0 });
  const last = view.getByRole('list', { name: /^Dispatches/ }).querySelector('li p')?.textContent;
  expect(last).toContain('stoat.connect.grab');
  expect(held.scene!.nodes.size).toBe(nodes);
  expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
});

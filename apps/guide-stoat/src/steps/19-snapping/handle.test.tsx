import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stoat as Stoat19 } from './Stoat';
import { Stoat as Stoat22 } from '../22-editing/Stoat';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
});

/** Start's connection handle, 20 px off its right edge, at 100%. */
const HANDLE = { clientX: 180, clientY: 80 };

describe.each([['19', Stoat19], ['22', Stoat22]])('step %s', (_step, Stoat) => {
  it.each<[string, PointerEventInit]>([
    ['Shift', { shiftKey: true }], ['Alt', { altKey: true }], ['Ctrl', { ctrlKey: true }],
  ])('takes a %s-click on a connection handle, and links nothing', (_key, mods) => {
    const warn = vi.spyOn(console, 'warn');
    const view = render(<Stoat />);
    const canvas = view.container.querySelector('.stoat-stage canvas')!;
    fireEvent.click(view.getByRole('button', { name: '100%' }));
    fireEvent.click(within(view.getByRole('listbox', { name: 'Boxes' })).getByRole('option', { name: /^Start/ }));
    const history = within(view.getByRole('listbox', { name: 'History' }));
    const entries = history.getAllByRole('option').length;
    const at = { ...HANDLE, ...mods, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, { ...at, buttons: 0 });
    const last = view.getByRole('list', { name: /^Dispatches/ }).querySelector('li p')?.textContent;
    expect(last).toContain('stoat.connect.grab');
    expect(history.getAllByRole('option')).toHaveLength(entries);
    expect(warn.mock.calls.flat().filter((text) => String(text).includes('exclusive claim'))).toEqual([]);
  });
});

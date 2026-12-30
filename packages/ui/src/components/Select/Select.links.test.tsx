import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox } from '../ComboBox';
import { Select } from './Select';

const PAGES = [
  { value: 'draw', label: 'Draw', href: '#draw' },
  { value: 'chart', label: 'Chart', href: '#chart' },
  { value: 'gone', label: 'Gone', href: '#gone', disabled: true },
];

/** The clicks that reached the page with their default left on, which the browser would follow. */
let followed: { href: string; meta: boolean; ctrl: boolean; shift: boolean }[] = [];
const follow = (e: MouseEvent) => {
  const link = (e.target as Element).closest('a');
  if (!link || e.defaultPrevented) return;
  followed.push({ href: link.getAttribute('href')!, meta: e.metaKey, ctrl: e.ctrlKey, shift: e.shiftKey });
  e.preventDefault();
};

beforeEach(() => { followed = []; window.addEventListener('click', follow); });
afterEach(() => { cleanup(); window.removeEventListener('click', follow); });

describe.each([
  ['Select', (onChange: () => void) => <Select aria-label="Page" selectedKey="draw" options={PAGES} onSelectionChange={onChange} />, /Page/],
  ['ComboBox', (onChange: () => void) => <ComboBox aria-label="Page" options={PAGES} onSelectionChange={onChange} />, /Show options/],
])('a %s option with an href', (_name, draw, trigger) => {
  const open = async () => {
    const onChange = vi.fn();
    render(draw(onChange));
    await userEvent.click(screen.getByRole('button', { name: trigger }));
    return onChange;
  };

  it('is a link a click follows, which closes the list and selects nothing', async () => {
    const onChange = await open();
    const row = screen.getByRole('option', { name: 'Chart' });
    expect(row.tagName).toBe('A');
    expect(row).toHaveAttribute('href', '#chart');
    await userEvent.click(row);
    expect(followed).toEqual([{ href: '#chart', meta: false, ctrl: false, shift: false }]);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it.each([['metaKey', 'meta'], ['ctrlKey', 'ctrl'], ['shiftKey', 'shift']] as const)('hands a click held with %s to the browser as it came', async (key, read) => {
    await open();
    fireEvent.click(screen.getByRole('option', { name: 'Chart' }), { [key]: true });
    expect(followed).toEqual([{ href: '#chart', meta: false, ctrl: false, shift: false, [read]: true }]);
  });

  it('goes nowhere while disabled', async () => {
    await open();
    fireEvent.click(screen.getByRole('option', { name: 'Gone' }), { metaKey: true });
    expect(followed).toEqual([]);
  });
});

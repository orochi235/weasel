import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

const color = (key: string, label: string): MenuEntry => ({ kind: 'color', key, label, value: '#336699', set: () => {} });
const row = (name: string) => screen.getByRole('menuitem', { name: new RegExp(`^${name}`) });

it('keeps a color row\'s picker on its row when a row is inserted above it', () => {
  const close = () => {};
  const before = [color('fill', 'Fill'), color('stroke', 'Stroke')];
  const { rerender } = render(<OpenPanels open={{ seq: 1, entries: before, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />);
  fireEvent.click(row('Stroke'));
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
  const after = [color('fill', 'Fill'), color('shadow', 'Shadow'), color('stroke', 'Stroke')];
  rerender(<OpenPanels open={{ seq: 1, entries: after, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />);
  expect(row('Shadow').getAttribute('aria-expanded')).toBe('false');
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
});

function openPicker(entries: MenuEntry[]) {
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
  fireEvent.click(row('Stroke'));
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
}

it('closes a color row\'s picker when the highlight moves to another row', () => {
  openPicker([color('fill', 'Fill'), color('stroke', 'Stroke')]);
  fireEvent.pointerMove(row('Fill'), { clientX: 5, clientY: 5 });
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('false');
});

it('closes a color row\'s picker when its row is pressed again', () => {
  openPicker([color('fill', 'Fill'), color('stroke', 'Stroke')]);
  fireEvent.click(row('Stroke'));
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('false');
});

it('closes a color row\'s picker when a submenu opens', () => {
  openPicker([
    color('stroke', 'Stroke'),
    { kind: 'submenu', key: 'more', label: 'More', entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }] },
  ]);
  fireEvent.click(row('More'));
  expect(screen.getAllByRole('menu')).toHaveLength(2);
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('false');
});

it('keeps a color row\'s picker open while the pointer leaves the panel for it', () => {
  openPicker([color('fill', 'Fill'), color('stroke', 'Stroke')]);
  fireEvent.pointerLeave(screen.getByRole('menu'));
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
});

it('leaves a right-click in a color row\'s picker to the browser, and blocks one on a row', () => {
  openPicker([color('fill', 'Fill'), color('stroke', 'Stroke')]);
  const input = screen.getByLabelText('Stroke', { selector: 'input[type="color"]' });
  expect(fireEvent.contextMenu(input)).toBe(true);
  expect(fireEvent.contextMenu(row('Fill'))).toBe(false);
});

it('leaves the menu alone when the pointer moves, presses, or clicks in a color row\'s picker', () => {
  openPicker([color('fill', 'Fill'), color('stroke', 'Stroke')]);
  const menu = screen.getByRole('menu');
  fireEvent.pointerLeave(menu);
  const input = screen.getByLabelText('Stroke', { selector: 'input[type="color"]' });
  fireEvent.pointerMove(input, { clientX: 500, clientY: 5 });
  fireEvent.pointerUp(input, { button: 0 });
  fireEvent.click(input);
  expect(menu.getAttribute('aria-activedescendant')).toBeNull();
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
});

it('edits a color row holding no color as unset, not as black', () => {
  openPicker([{ kind: 'color', key: 'stroke', label: 'Stroke', value: undefined, alpha: true, set: () => {} }]);
  expect(screen.getByRole('slider')).toBeDisabled();
  expect(document.querySelector('[data-unset]')).not.toBeNull();
});

describe('a color pick not yet committed', () => {
  function pickRed(set: (hex: string) => void) {
    const entries: MenuEntry[] = [color('fill', 'Fill'), { kind: 'color', key: 'stroke', label: 'Stroke', value: '#336699', set }];
    const view = render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
    fireEvent.click(row('Stroke'));
    fireEvent.input(screen.getByLabelText('Stroke', { selector: 'input[type="color"]' }), { target: { value: '#ff0000' } });
    return { entries, ...view };
  }

  it('is written once when the highlight moves to another row and the picker goes', () => {
    const set = vi.fn();
    pickRed(set);
    fireEvent.pointerMove(row('Fill'), { clientX: 5, clientY: 5 });
    expect(row('Stroke').getAttribute('aria-expanded')).toBe('false');
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]![0]).toMatch(/^#ff0000/);
  });

  it('is written once when the menu is replaced mid-pick', () => {
    const set = vi.fn();
    const { entries, rerender } = pickRed(set);
    rerender(<OpenPanels open={{ seq: 2, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={() => {}} />);
    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0]![0]).toMatch(/^#ff0000/);
  });
});

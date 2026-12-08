import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { HoldProps } from '../Disabled';
import { Select } from './Select';

afterEach(cleanup);

const OPTIONS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green' },
];

function openList() {
  const trigger = screen.getByRole('button', { name: /Color/ });
  act(() => trigger.focus());
  act(() => { fireEvent.keyDown(trigger, { key: 'ArrowDown' }); });
  act(() => { fireEvent.keyUp(trigger, { key: 'ArrowDown' }); });
  expect(screen.getByRole('listbox')).toBeTruthy();
}

describe('a Select held or disabled while its list is open', () => {
  it('closes the list, and does not open it again once the hold lifts', () => {
    const onOpenChange = vi.fn();
    const at = (hold: HoldProps) => <Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" onOpenChange={onOpenChange} {...hold} />;
    const { rerender } = render(at({}));
    openList();
    rerender(at({ disabled: true, disabledReason: 'Locked' }));
    expect(screen.queryByRole('listbox')).toBeNull();
    rerender(at({}));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('closes the list when disabled with no reason, so none of its rows can be chosen', () => {
    const onChange = vi.fn();
    const at = (disabled: boolean) => <Select aria-label="Color" options={OPTIONS} defaultSelectedKey="r" onSelectionChange={onChange} disabled={disabled} />;
    const { rerender } = render(at(false));
    openList();
    const green = screen.getByRole('option', { name: 'Green' });
    rerender(at(true));
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(green);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('marks a trigger held disabled for a reason as disabled, and keeps it focusable', () => {
    render(<Select aria-label="Color" options={OPTIONS} disabled disabledReason="Locked" />);
    const trigger = screen.getByRole('button', { name: /Color/ });
    expect(trigger).toHaveAttribute('aria-disabled', 'true');
    expect(trigger).not.toBeDisabled();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, screen, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox, ComboBoxItem } from './ComboBox';

const OPTIONS = [
  { value: 'r', label: 'Red' },
  { value: 'g', label: 'Green', disabled: true, disabledReason: 'Out of stock' },
  { value: 'b', label: 'Blue' },
];

describe('a ComboBox with a disabled option', () => {
  it('lands its arrow keys on the option, which reads as disabled and says why', async () => {
    const user = userEvent.setup();
    render(<ComboBox label="Color" options={OPTIONS} />);
    const input = screen.getByRole('combobox');
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const green = await screen.findByRole('option', { name: 'Green' });
    expect(input.getAttribute('aria-activedescendant')).toBe(green.id);
    expect(green).toHaveAttribute('aria-disabled', 'true');
    expect(green).toHaveAccessibleDescription('Out of stock');
    await user.keyboard('{ArrowDown}');
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Blue' }).id);
  });

  it('commits nothing on Enter or a click there, and stays open', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onSelectionChange = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} onCommit={onCommit} onSelectionChange={onSelectionChange} />);
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await user.click(screen.getByRole('option', { name: 'Green' }));
    expect(onCommit).not.toHaveBeenCalled();
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('selects nothing on Tab there, and lets focus move on', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <>
        <ComboBox label="Color" options={OPTIONS} onCommit={onCommit} onSelectionChange={onSelectionChange} />
        <button type="button">next</button>
      </>,
    );
    await user.tab();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    await screen.findByRole('option', { name: 'Green' });
    await user.tab();
    expect(onCommit).not.toHaveBeenCalled();
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'next' })).toHaveFocus();
  });
});

describe('a held ComboBox that allows custom values', () => {
  it.each([
    ['read-only', { readOnly: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
  ])('commits no typed text on Enter when %s', async (_, hold) => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Part" options={OPTIONS} allowsCustomValue inputValue="foo" onCommit={onCommit} {...hold} />);
    await user.tab();
    expect(screen.getByRole('combobox')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onCommit).not.toHaveBeenCalled();
  });
});

describe('a ComboBox held while its list is open', () => {
  it.each([
    ['read-only', { readOnly: true }],
    ['disabled', { disabled: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
  ])('shuts the list and takes no pick when %s, and does not reopen when the hold lifts', async (_, hold) => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onSelectionChange = vi.fn();
    const at = (held: object) => (
      <ComboBox label="Color" options={OPTIONS} defaultSelectedKey="r" onCommit={onCommit} onSelectionChange={onSelectionChange} {...held} />
    );
    const { rerender } = render(at({}));
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    const blue = await screen.findByRole('option', { name: 'Blue' });
    rerender(at(hold));
    expect(screen.queryByRole('listbox')).toBeNull();
    // A press that was already under way when the hold arrived.
    fireEvent.click(blue);
    rerender(at({}));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Red');
  });
});

describe('a ComboBox row that runs an action or follows a link', () => {
  const rows = (onAction: () => void) => [
    <ComboBoxItem key="r" id="r">Red</ComboBoxItem>,
    <ComboBoxItem key="new" id="new" href="#new">New color…</ComboBoxItem>,
    <ComboBoxItem key="more" id="more" onAction={onAction}>More…</ComboBoxItem>,
  ];

  it.each([['link', 'New color…'], ['action', 'More…']])('commits nothing when its %s row is clicked or entered', async (_, name) => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onAction = vi.fn();
    render(<ComboBox label="Color" defaultSelectedKey="r" onCommit={onCommit}>{rows(onAction)}</ComboBox>);
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name }));
    expect(onCommit).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('listbox');
    const target = screen.getByRole('option', { name }).id;
    for (let i = 0; i < 4 && screen.getByRole('combobox').getAttribute('aria-activedescendant') !== target; i++) {
      await user.keyboard('{ArrowDown}');
    }
    expect(screen.getByRole('combobox').getAttribute('aria-activedescendant')).toBe(target);
    await user.keyboard('{Enter}');
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits nothing for a clicked action row when the selection and text are both controlled and differ', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onAction = vi.fn();
    function Owned() {
      const [text, setText] = useState('Re');
      return (
        <ComboBox label="Color" selectedKey="r" inputValue={text} onInputChange={setText} onCommit={onCommit}>
          {rows(onAction)}
        </ComboBox>
      );
    }
    render(<Owned />);
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name: 'More…' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });
});

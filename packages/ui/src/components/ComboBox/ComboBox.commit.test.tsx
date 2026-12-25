import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox, ComboBoxItem } from './ComboBox';

const OPTIONS = [
  { value: 'r' as const, label: 'Red' },
  { value: 'g' as const, label: 'Green' },
  { value: 'b' as const, label: 'Blue' },
];

describe('what a ComboBox commits', () => {
  it('commits nothing when a form reset puts its default option back', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(
      <form>
        <ComboBox label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" onCommit={onCommit} />
        <button type="reset">Reset</button>
      </form>,
    );
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await user.click(await screen.findByRole('option', { name: 'Green' }));
    expect(onCommit).toHaveBeenCalledWith({ source: 'option', key: 'g' });
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect((screen.getByRole('combobox') as HTMLInputElement).value).toBe('Red');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('leaves a highlighted option alone on Safari\'s composition-ending Enter, keyCode 229', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onSelectionChange = vi.fn();
    render(<ComboBox label="Color" options={OPTIONS} onCommit={onCommit} onSelectionChange={onSelectionChange} />);
    await user.tab();
    await user.keyboard('gr{ArrowDown}');
    expect(screen.getByRole('combobox').getAttribute('aria-activedescendant')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter', keyCode: 229 });
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits no text on a modified or repeated Enter, which React Aria does not commit', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ComboBox label="Part" options={OPTIONS} allowsCustomValue onCommit={onCommit} />);
    await user.tab();
    await user.keyboard('3001{Control>}{Enter}{/Control}');
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter', repeat: true });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits no option for Enter on a selected row that runs an action', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    const onAction = vi.fn();
    render(
      <ComboBox label="Color" defaultSelectedKey="g" onCommit={onCommit}>
        <ComboBoxItem id="r">Red</ComboBoxItem>
        <ComboBoxItem id="g" onAction={onAction}>Green</ComboBoxItem>
      </ComboBox>,
    );
    await user.click(screen.getByRole('button', { name: /Show options/ }));
    await screen.findByRole('option', { name: 'Green' });
    await user.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('commits typed text on a Tab while the list is open, as React Aria does', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<><ComboBox label="Part" options={OPTIONS} allowsCustomValue onCommit={onCommit} /><button type="button">next</button></>);
    await user.tab();
    await user.keyboard('bl');
    await screen.findByRole('listbox');
    await user.tab();
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: 'text', text: 'bl' });
  });
});

describe('a disabled ComboBox in a form', () => {
  it.each([
    ['disabled', { disabled: true }],
    ['disabled for a reason', { disabled: true, disabledReason: 'Locked' }],
  ])('submits nothing when %s, with or without custom values, and submits when read-only', (_, hold) => {
    const form = () => new FormData(document.querySelector('form')!);
    const at = (props: object) => <form><ComboBox label="Color" name="color" options={OPTIONS} defaultSelectedKey="r" {...props} /></form>;
    const { rerender } = render(at(hold));
    expect(form().has('color')).toBe(false);
    rerender(at({ ...hold, allowsCustomValue: true }));
    expect(form().has('color')).toBe(false);
    rerender(at({ readOnly: true }));
    expect(form().get('color')).toBe('r');
  });
});

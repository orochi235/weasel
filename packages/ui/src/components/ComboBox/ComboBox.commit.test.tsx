import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox } from './ComboBox';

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
});

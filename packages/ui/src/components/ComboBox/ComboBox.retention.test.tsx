import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox } from './ComboBox';

const options = [{ value: 'brick', label: 'Brick 2 x 4' }];

it('lets the owner clear a controlled input after the selected option leaves', () => {
  const onInputChange = vi.fn();
  const at = (rows: typeof options, text: string) => (
    <ComboBox options={rows} selectedKey="brick" inputValue={text} onInputChange={onInputChange} aria-label="Part" />
  );
  const { rerender } = render(at(options, 'Brick 2 x 4'));
  rerender(at([], 'Brick 2 x 4'));
  rerender(at([], ''));
  expect(screen.getByRole('combobox')).toHaveValue('');
  expect(onInputChange).not.toHaveBeenCalled();
});

it('reports a user clearing a controlled input after the selected option leaves', async () => {
  const onInputChange = vi.fn();
  const at = (rows: typeof options) => (
    <ComboBox options={rows} selectedKey="brick" inputValue="Brick 2 x 4" onInputChange={onInputChange} aria-label="Part" />
  );
  const { rerender } = render(at(options));
  rerender(at([]));
  await userEvent.setup().clear(screen.getByRole('combobox'));
  expect(onInputChange).toHaveBeenLastCalledWith('');
});

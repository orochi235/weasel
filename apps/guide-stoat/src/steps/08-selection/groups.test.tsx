import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Stoat } from './Stoat';

it('disables Ungroup while a member of the selected group is locked', () => {
  render(<Stoat />);
  const button = (name: string) => screen.getByRole('button', { name });
  const boxes = screen.getByRole('listbox', { name: 'Boxes' });
  fireEvent.click(within(boxes).getByRole('option', { name: 'Group (Work, Done)' }));
  expect(button('Ungroup')).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Lock work' }));
  expect(within(boxes).getByRole('option', { name: 'Group (Work, Done)' })).toHaveAttribute('aria-selected', 'true');
  expect(button('Ungroup')).toBeDisabled();
});

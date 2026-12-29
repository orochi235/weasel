import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComboBox } from './ComboBox';

it('keeps a dismissed ComboBox closed on failure until another query', async () => {
  const user = userEvent.setup();
  const at = (loadError: Error | null, options = [{ value: 'brick', label: 'Brick' }]) => (
    <ComboBox aria-label="Part" options={options} loading={loadError === null} loadError={loadError} />
  );
  const { rerender } = render(at(null));
  await user.tab();
  await user.keyboard('br');
  await screen.findByRole('listbox');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).toBeNull();
  rerender(at(new Error('offline')));
  expect(screen.queryByRole('alert')).toBeNull();

  rerender(at(null, []));
  await user.keyboard('br');
  rerender(at(new Error('offline'), []));
  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load options");
});

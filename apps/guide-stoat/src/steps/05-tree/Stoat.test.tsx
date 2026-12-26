import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Stoat } from './Stoat';

afterEach(cleanup);

it.each(['Move group', 'Turn group'])('disables %s while the group or its layer is locked', (command) => {
  const { getByRole } = render(<Stoat />);
  const button = (name: string) => getByRole('button', { name }) as HTMLButtonElement;
  const press = (name: string) => fireEvent.click(button(name));
  expect(button(command).disabled).toBe(false);

  for (const lock of ['Lock group', 'Lock boxes layer']) {
    press(lock);
    expect(button(command).disabled, lock).toBe(true);
    press(lock);
    expect(button(command).disabled, `${lock}, taken off`).toBe(false);
  }
});

it('turns Move group off before the group leaves what the view can reach', () => {
  const { getByRole } = render(<Stoat />);
  const move = () => getByRole('button', { name: 'Move group' }) as HTMLButtonElement;
  let presses = 0;
  while (!move().disabled && presses < 50) {
    fireEvent.click(move());
    presses++;
  }
  // The group starts at y = 30, 100 tall; its bottom may come down to the pan limit's 500.
  expect(presses).toBe(9);
  expect(getByRole('button', { name: 'Turn group' })).toHaveProperty('disabled', false);
});

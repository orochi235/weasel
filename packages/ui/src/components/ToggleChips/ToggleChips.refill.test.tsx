import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ToggleChips } from './ToggleChips';

function Chips({ off = [] as string[], refill = true }) {
  const [value, setValue] = useState<string[]>(['a']);
  return <ToggleChips aria-label="Set" refill={refill} value={value} onChange={setValue} items={['a', 'b', 'c'].map((v) => ({ value: v, label: v, disabled: off.includes(v) }))} />;
}

const on = () => screen.getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);

it('turns every enabled chip on when the last one on is turned off', () => {
  render(<Chips off={['c']} />);
  fireEvent.click(screen.getByRole('button', { name: 'a' }));
  expect(on()).toEqual(['a', 'b']);
});

it('turns one of several off as usual', () => {
  render(<Chips />);
  fireEvent.click(screen.getByRole('button', { name: 'b' }));
  fireEvent.click(screen.getByRole('button', { name: 'a' }));
  expect(on()).toEqual(['b']);
});

it('leaves none on without it', () => {
  render(<Chips refill={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'a' }));
  expect(on()).toEqual([]);
});

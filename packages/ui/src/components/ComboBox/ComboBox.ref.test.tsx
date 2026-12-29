import { createRef } from 'react';
import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ComboBox } from './ComboBox';

it('hands its ref the input', () => {
  const ref = createRef<HTMLInputElement>();
  const { unmount } = render(<ComboBox ref={ref} label="Part" options={[]} />);
  expect(ref.current).toBe(screen.getByRole('combobox', { name: 'Part' }));
  unmount();
  expect(ref.current).toBeNull();
});

it('takes its ref through the React 18 ref channel', () => {
  expect((ComboBox as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.forward_ref'));
});

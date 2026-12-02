import { createRef } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

afterEach(cleanup);

it('hands its ref the input', () => {
  const ref = createRef<HTMLInputElement>();
  render(<UnitField ref={ref} value={1} onChange={() => {}} aria-label="Width" />);
  expect(ref.current).toBe(screen.getByRole('spinbutton', { name: 'Width' }));
});

// React 18, which the package's peer range allows, hands a plain function component no `ref`.
it('takes its ref through forwardRef', () => {
  expect((UnitField as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.forward_ref'));
});

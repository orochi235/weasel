import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { NumberField, UnitField } from '@weasel-js/ui/components/NumberField';

afterEach(cleanup);

test.each([
  ['UnitField', <UnitField key="u" aria-label="Width" value={4} onChange={() => {}} steppers stepperSide="end" width="fit" />],
  ['NumberField', <NumberField key="n" aria-label="Width" value={4} stepperSide="end" width="fit" />],
])('a fitted %s narrows its input to keep its steppers in a cell too small for both', (_, field) => {
  render(<div style={{ width: 75, ['--wzl-number-field-width' as string]: '12ch' }}>{field}</div>);
  const button = screen.getByRole('button', { name: 'Increase Width' });
  const frame = button.closest('[data-stepper-side]')!.getBoundingClientRect();
  expect(frame.width).toBeLessThanOrEqual(75.5);
  expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(frame.right + 0.5);
  expect(button.getBoundingClientRect().width).toBeGreaterThan(8);
});

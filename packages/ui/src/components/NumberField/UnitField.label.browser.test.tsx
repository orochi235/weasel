import '@weasel-js/theme/tokens.css';
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { UnitField } from '@weasel-js/ui/components/NumberField';

afterEach(cleanup);

// Hiding and block boundaries come from CSS, which jsdom does not lay out.
test.each([
  ['outside the field', (inner: ReactNode) => <><label htmlFor="w">{inner}</label><UnitField id="w" value={1} onChange={() => {}} steppers /></>],
  ['wrapped around it', (inner: ReactNode) => <label>{inner}<UnitField value={1} onChange={() => {}} steppers /></label>],
])('steppers named after a label %s leave out hidden text and keep block boundaries', (_, labelled) => {
  render(labelled(
    <>
      <span style={{ display: 'block' }}>Stroke</span>
      <span style={{ display: 'block' }}>width</span>
      <span style={{ display: 'none' }}>internal</span>
      <span style={{ visibility: 'hidden' }}>help</span>
    </>,
  ));
  expect(screen.getByRole('button', { name: 'Increase Stroke width' })).toBeTruthy();
});

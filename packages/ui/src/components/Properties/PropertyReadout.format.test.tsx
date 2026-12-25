import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { decimal } from '@weasel-js/quantity';
import { PropertyReadout } from './PropertyReadout';

const fmt = (v: number) => `fmt ${v}`;
const display = decimal({ places: 0 });

describe('PropertyReadout reads `format` as a slider readout\'s text only', () => {
  it('shows a typed field\'s display, not its format', () => {
    const { container } = render(<PropertyReadout kind="number" name="Gap" control="input" value={4.4} display={display} format={fmt} onChange={() => {}} />);
    expect(container.textContent).toBe('4');
  });

  it('shows a field with no control by its display', () => {
    const { container } = render(<PropertyReadout kind="number" name="Gap" value={4.4} display={display} format={fmt} onChange={() => {}} />);
    expect(container.textContent).toBe('4');
  });

  it('shows a slider by its format', () => {
    const { container } = render(<PropertyReadout kind="number" name="Gap" control="slider" value={4.4} display={display} format={fmt} onChange={() => {}} />);
    expect(container.textContent).toBe('fmt 4.4');
  });
});

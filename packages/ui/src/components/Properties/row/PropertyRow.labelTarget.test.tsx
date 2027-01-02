import { useState } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from '../../Input';
import { PropertyRow } from './PropertyRow';

/** The row's `<label>`, the element whose `control` a click on the label activates. */
const rowLabel = (): HTMLLabelElement => screen.getByText('Width').closest('label')!;

describe('PropertyRow points its label at the control that claims it', () => {
  it('keeps the row id on an unnamed Input', () => {
    render(<PropertyRow label="Width" htmlFor="width"><Input /></PropertyRow>);
    const input = screen.getByRole('textbox');
    expect(input.id).toBe('width');
    expect(rowLabel().control).toBe(input);
  });

  it('follows a named Input with no id: the label wraps it and names no other target', () => {
    render(<PropertyRow label="Width" htmlFor="width"><Input aria-label="Box width" /></PropertyRow>);
    const input = screen.getByRole('textbox', { name: 'Box width' });
    expect(rowLabel().hasAttribute('for')).toBe(false);
    expect(rowLabel().control).toBe(input);
  });

  it('follows a named Input carrying its own id', () => {
    render(<PropertyRow label="Width" htmlFor="width"><Input aria-label="Box width" id="mine" /></PropertyRow>);
    expect(rowLabel().htmlFor).toBe('mine');
    expect(rowLabel().control).toBe(screen.getByRole('textbox', { name: 'Box width' }));
  });

  it('follows a name added after mount, and comes back when it goes', () => {
    const { rerender } = render(<PropertyRow label="Width" htmlFor="width"><Input /></PropertyRow>);
    rerender(<PropertyRow label="Width" htmlFor="width"><Input aria-label="Box width" /></PropertyRow>);
    expect(rowLabel().control).toBe(screen.getByRole('textbox', { name: 'Box width' }));
    rerender(<PropertyRow label="Width" htmlFor="width"><Input /></PropertyRow>);
    expect(rowLabel().htmlFor).toBe('width');
    expect(rowLabel().control).toBe(screen.getByRole('textbox'));
  });

  it('keeps the row id while a control carrying it is in the row, beside a self-named one', () => {
    render(
      <PropertyRow label="Width" htmlFor="width">
        <Input />
        <Input aria-label="Units" id="units" />
      </PropertyRow>,
    );
    expect(rowLabel().htmlFor).toBe('width');
    expect(rowLabel().control).toBe(document.getElementById('width'));
  });
});

it('follows the remaining control when a child removes the original target', async () => {
  function Original() {
    const [show, setShow] = useState(true);
    return <><button type="button" onClick={() => setShow(false)}>Remove original</button>{show && <input id="width" />}</>;
  }
  render(<PropertyRow label="Width" htmlFor="width"><Original /><Input id="units" aria-label="Units" /></PropertyRow>);
  expect(rowLabel().htmlFor).toBe('width');
  fireEvent.click(screen.getByRole('button', { name: 'Remove original' }));
  await waitFor(() => expect(rowLabel().control).toBe(screen.getByRole('textbox', { name: 'Units' })));
});

it.each(['block', 'inline'] as const)('reserves the primary id in a %s row with a kit readout', (layout) => {
  render(<PropertyRow label="Width" htmlFor="width" layout={layout} readout={<Input data-testid="readout" />}><Input data-testid="primary" /></PropertyRow>);
  expect(screen.getByTestId('readout').querySelector('input')?.id).not.toBe('width');
  expect(rowLabel().control).toBe(screen.getByTestId('primary').querySelector('input'));
});

it('keeps the primary control mounted when a paired readout appears', () => {
  const { rerender } = render(<PropertyRow label="Width" layout="inline" pairReadout><Input /></PropertyRow>);
  const primary = screen.getByRole('textbox');
  rerender(<PropertyRow label="Width" layout="inline" pairReadout readout="50%"><Input /></PropertyRow>);
  expect(screen.getByRole('textbox')).toBe(primary);
});

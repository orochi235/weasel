import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from '../../Input';
import { PropertyField } from '../PropertyField';
import { PropertyRow } from './PropertyRow';

const row = (layout: 'block' | 'inline', disabled: boolean, extra: { disabledReason?: string; onChange?: (v: string) => void } = {}) => (
  <PropertyRow
    label="Width"
    layout={layout}
    disabled={disabled}
    disabledReason={extra.disabledReason}
    readout={<Input aria-label="Width readout" defaultValue="4" onChange={extra.onChange} />}
  >
    <input aria-label="Width control" />
  </PropertyRow>
);

describe('PropertyRow holds a control in its readout as it holds its children', () => {
  for (const layout of ['block', 'inline'] as const) {
    it(`disables a kit Input readout in a ${layout} row`, () => {
      render(row(layout, true));
      expect(screen.getByRole('textbox', { name: 'Width readout' })).toBeDisabled();
    });

    it(`tells a ${layout} row's reason to its readout's control`, () => {
      render(row(layout, true, { disabledReason: 'Locked by the preset' }));
      const readout = screen.getByRole('textbox', { name: 'Width readout' });
      const by = (readout.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      expect(by.length).toBeGreaterThan(0);
      expect(by.map((id) => document.getElementById(id)?.textContent ?? '').join(' ')).toContain('Locked by the preset');
    });

    it(`keeps a ${layout} row's readout mounted and stops its edit when the row turns disabled mid-edit`, () => {
      const onChange = vi.fn();
      const { rerender } = render(row(layout, false, { onChange }));
      const readout = screen.getByRole('textbox', { name: 'Width readout' });
      act(() => readout.focus());
      fireEvent.change(readout, { target: { value: '5' } });
      expect(onChange).toHaveBeenCalledTimes(1);
      rerender(row(layout, true, { onChange }));
      expect(screen.getByRole('textbox', { name: 'Width readout' })).toBe(readout);
      expect(readout).toBeDisabled();
    });
  }

  it('leaves holds={false} rows\' readouts live', () => {
    render(
      <PropertyRow label="Width" disabled holds={false} readout={<Input aria-label="Width readout" />}>
        <input aria-label="Width control" />
      </PropertyRow>,
    );
    expect(screen.getByRole('textbox', { name: 'Width readout' })).not.toBeDisabled();
  });

  it('leaves a slider row as it was: its readout disabled with the row', () => {
    render(<PropertyField kind="number" control="slider" label="Blur" value={4} min={0} max={10} disabled onChange={() => {}} />);
    expect(screen.getByRole('spinbutton')).toBeDisabled();
  });
});

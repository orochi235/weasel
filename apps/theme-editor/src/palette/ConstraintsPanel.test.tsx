import { DEFAULT_CONSTRAINTS } from '@weasel-js/theme/engine';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConstraintsPanel } from './ConstraintsPanel';

describe('<ConstraintsPanel>', () => {
  afterEach(cleanup);

  it('shows every gate group, and the count unless the caller fixes it', () => {
    const { rerender } = render(<PropertyPanel title="c"><ConstraintsPanel c={DEFAULT_CONSTRAINTS} onSet={vi.fn()} onInput={vi.fn()} /></PropertyPanel>);
    for (const label of ['Colors', 'Order', 'Min hue gap', 'Min contrast', 'From surface', 'Between colors', 'Target', 'Pull', 'Fraction of cap', 'Equalize']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    rerender(<PropertyPanel title="c"><ConstraintsPanel c={DEFAULT_CONSTRAINTS} onSet={vi.fn()} onInput={vi.fn()} fixedCount /></PropertyPanel>);
    expect(screen.queryByText('Colors')).toBeNull();
  });

  it('reads a hue gap typed in degrees as the share of the even spacing it is', () => {
    const onSet = vi.fn();
    render(<PropertyPanel title="c"><ConstraintsPanel c={{ ...DEFAULT_CONSTRAINTS, count: 12, hueFloor: 0 }} onSet={onSet} onInput={vi.fn()} /></PropertyPanel>);
    const readout = screen.getByRole('spinbutton', { name: 'Min hue gap' });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: '15' } });
    fireEvent.blur(readout);
    expect(onSet).toHaveBeenLastCalledWith('hueFloor', 0.5);
  });
});

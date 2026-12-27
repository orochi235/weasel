import { DEFAULT_CONSTRAINTS, type Constraints } from '@weasel-js/theme/engine';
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

  it('shows a value finer than the slider steps by, without float noise', () => {
    const shown = (c: Partial<Constraints>, name: string) => {
      const { unmount } = render(<PropertyPanel title="c"><ConstraintsPanel c={{ ...DEFAULT_CONSTRAINTS, ...c }} onSet={vi.fn()} onInput={vi.fn()} /></PropertyPanel>);
      const text = screen.getByRole<HTMLInputElement>('spinbutton', { name }).value;
      unmount();
      return text;
    };
    expect(shown({}, 'Min hue gap')).toBe('32.4');
    expect(shown({ hueFloor: (13 * 10) / 360 }, 'Min hue gap')).toBe('13');
    expect(shown({ minContrast: 3.25 }, 'Min contrast')).toBe('3.25');
  });

  it.each([
    ['Min contrast', '8', 'minContrast', 8],
    ['Min contrast', '30', 'minContrast', 21],
    ['From surface', '0.7', 'minSurfaceDistance', 0.7],
    ['Between colors', '0.5', 'minDistance', 0.5],
  ])('keeps a stricter %s of %s typed past the track', (name, text, key, value) => {
    const onSet = vi.fn();
    render(<PropertyPanel title="c"><ConstraintsPanel c={DEFAULT_CONSTRAINTS} onSet={onSet} onInput={vi.fn()} /></PropertyPanel>);
    const readout = screen.getByRole('spinbutton', { name });
    fireEvent.focus(readout);
    fireEvent.change(readout, { target: { value: text } });
    fireEvent.blur(readout);
    expect(onSet).toHaveBeenLastCalledWith(key, value);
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

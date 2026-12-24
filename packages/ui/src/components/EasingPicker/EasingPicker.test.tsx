import { describe, expect, it, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { EasingPicker } from './EasingPicker';
import { EASING_NAMES } from '@weasel-js/geom';

describe('EasingPicker', () => {
  it('shows linear when there is no easing', () => {
    render(<EasingPicker value={undefined} onChange={() => {}} />);
    expect(screen.getByLabelText(/easing/i)).toHaveValue('linear');
  });

  it('shows the name of a named easing', () => {
    render(<EasingPicker value="easeOutBack" onChange={() => {}} />);
    expect(screen.getByLabelText(/easing/i)).toHaveValue('easeOutBack');
  });

  it('offers every built-in name', () => {
    render(<EasingPicker value={undefined} onChange={() => {}} />);
    expect(screen.getAllByRole('option').map((o) => o.textContent))
      .toEqual(['linear', ...EASING_NAMES.filter((n) => n !== 'linear')]);
  });

  it('writes a name when one is chosen', () => {
    const onChange = vi.fn();
    render(<EasingPicker value={undefined} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/easing/i), { target: { value: 'easeOutBack' } });
    expect(onChange).toHaveBeenCalledWith('easeOutBack');
  });

  it('clears the easing when linear is chosen', () => {
    const onChange = vi.fn();
    render(<EasingPicker value="easeOutBack" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText(/easing/i), { target: { value: 'linear' } });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('shows a bezier spec as a custom entry rather than a name', () => {
    render(<EasingPicker value={{ bezier: [0.4, 0, 0.2, 1] }} onChange={() => {}} />);
    expect(screen.getByLabelText(/easing/i)).toHaveValue('custom');
    expect(screen.getByText('cubic-bezier(0.4, 0, 0.2, 1)')).toBeInTheDocument();
  });

  it('shows a hand-written function as custom and offers no conversion of it', () => {
    const onChange = vi.fn();
    render(<EasingPicker value={(t) => t ** 4} onChange={onChange} />);
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('custom');
    expect(screen.queryByRole('button', { name: 'Convert to bezier' })).toBeNull();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'linear' } });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('converts a named easing to control points on request', () => {
    const onChange = vi.fn();
    render(<EasingPicker value="easeInOutSine" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /convert to bezier/i }));
    expect(onChange).toHaveBeenCalledWith({ bezier: [0.36434, 0, 0.63566, 1] });
  });

  it('converts every named curve that has a cubic to its own control points, never the CSS default', () => {
    for (const name of ['easeOutExpo', 'easeInCubic', 'easeOutBack', 'easeInCirc'] as const) {
      const onChange = vi.fn();
      const { unmount } = render(<EasingPicker value={name} onChange={onChange} />);
      fireEvent.click(screen.getByRole('button', { name: /convert to bezier/i }));
      expect(onChange.mock.calls[0]![0].bezier).not.toEqual([0.25, 0.1, 0.25, 1]);
      unmount();
    }
  });

  it('offers no conversion of a curve no single cubic draws', () => {
    for (const name of ['easeOutElastic', 'easeInOutBounce', 'easeInOutQuad', 'easeInOutBack', 'easeInOutCubic', 'easeInQuart'] as const) {
      const { unmount } = render(<EasingPicker value={name} onChange={() => {}} />);
      expect(screen.queryByRole('button', { name: /convert to bezier/i })).toBeNull();
      unmount();
    }
  });

  it('marks its convert button as held while read-only, and tells the reason', () => {
    const onChange = vi.fn();
    render(<EasingPicker value="easeInOutSine" onChange={onChange} readOnly readOnlyReason="Shared" />);
    const convert = screen.getByRole('button', { name: /convert to bezier/i });
    expect(convert).toHaveAttribute('aria-disabled', 'true');
    expect(convert).toHaveAttribute('data-disabled');
    expect(convert).toHaveAccessibleDescription('Shared');
    fireEvent.click(convert);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('draws the curve it is showing', () => {
    render(<EasingPicker value="easeInQuad" onChange={() => {}} />);
    const pts = screen.getByTestId('easing-preview').querySelector('polyline')!.getAttribute('points')!
      .split(' ').map((p) => p.split(',').map(Number));
    const inner = pts.slice(1, -1);
    expect(inner.length).toBeGreaterThan(2);
    // An ease-in runs under the diagonal: y grows downward, so each sample sits below 100 - x.
    for (const [x, y] of inner) expect(y).toBeGreaterThan(100 - x);
  });

  it('frames the dip and overshoot of a Back curve rather than clipping them', () => {
    for (const name of ['easeInBack', 'easeOutBack'] as const) {
      const { unmount } = render(<EasingPicker value={name} onChange={() => {}} />);
      const svg = screen.getByTestId('easing-preview');
      const [, top, , height] = svg.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
      const ys = svg.querySelector('polyline')!.getAttribute('points')!.split(' ').map((p) => Number(p.split(',')[1]));
      expect(ys.some((y) => y < 0 || y > 100)).toBe(true);
      for (const y of ys) {
        expect(y).toBeGreaterThanOrEqual(top);
        expect(y).toBeLessThanOrEqual(top + height);
      }
      unmount();
    }
  });

  it('keeps a held menu shut: no press opens it and no key moves its choice', () => {
    for (const hold of [{ readOnly: true, readOnlyReason: 'Shared' }, { disabled: true, disabledReason: 'Locked' }]) {
      const { unmount } = render(<EasingPicker value="easeInQuad" onChange={() => {}} {...hold} />);
      const menu = screen.getByRole('combobox');
      expect(fireEvent.mouseDown(menu)).toBe(false);
      expect(document.activeElement).toBe(menu);
      for (const key of [' ', 'Enter', 'ArrowDown', 'e']) expect(fireEvent.keyDown(menu, { key })).toBe(false);
      expect(fireEvent.keyDown(menu, { key: 'Tab' })).toBe(true);
      unmount();
    }
  });

  it('cancels touch activation without focusing a held menu', () => {
    const { rerender } = render(<EasingPicker value={undefined} onChange={() => {}} readOnly />);
    const menu = screen.getByRole('combobox');
    expect(fireEvent.touchEnd(menu)).toBe(false);
    expect(menu).not.toHaveFocus();
    rerender(<EasingPicker value={undefined} onChange={() => {}} />);
    expect(fireEvent.touchEnd(menu)).toBe(true);
  });

  it('opens an unheld menu as usual', () => {
    render(<EasingPicker value="easeInQuad" onChange={() => {}} />);
    const menu = screen.getByRole('combobox');
    expect(fireEvent.mouseDown(menu)).toBe(true);
    expect(fireEvent.keyDown(menu, { key: 'ArrowDown' })).toBe(true);
  });
});

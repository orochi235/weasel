import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HistoryDemo } from '../HistoryDemo';

afterEach(cleanup);

describe('HistoryDemo', () => {
  it('shows a merged recolor as one entry with its push count, in the main stack and in a session', () => {
    render(<HistoryDemo />);
    const slider = screen.getByRole('slider', { name: 'hue' });
    for (const hue of [40, 60, 80]) fireEvent.change(slider, { target: { value: String(hue) } });
    expect(screen.getAllByText('Recolor c1')).toHaveLength(1);
    expect(screen.getByText('×3')).toBeTruthy();

    fireEvent.click(screen.getByText('Begin edit session'));
    for (const hue of [100, 120]) fireEvent.change(slider, { target: { value: String(hue) } });
    expect(screen.getByText('×2')).toBeTruthy();
  });

  it('re-renders on undo through the subscription', () => {
    render(<HistoryDemo />);
    fireEvent.click(screen.getByText('Add'));
    expect(screen.getByText('Add c5')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(screen.getByRole('option', { name: 'Initial' })).toHaveAttribute('aria-selected', 'true');
  });

  it('jumps back through the history from its list', () => {
    render(<HistoryDemo />);
    fireEvent.click(screen.getByText('Add'));
    fireEvent.click(screen.getByText('Add'));
    fireEvent.click(screen.getByRole('option', { name: 'Initial' }));
    expect(screen.queryByText('c5', { selector: 'button' })).toBeNull();
    expect(screen.getByRole('option', { name: 'Add c6' })).toHaveAttribute('aria-selected', 'false');
  });

  it('marks the chip the slider edits as the current one', () => {
    render(<HistoryDemo />);
    expect(screen.getByRole('button', { name: 'c1' })).toHaveAttribute('aria-current', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'c2' }));
    expect(screen.getByRole('button', { name: 'c2' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'c1' })).not.toHaveAttribute('aria-current');
  });

  it("wraps a new chip's hue into the slider's 0 to 359", () => {
    render(<HistoryDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'c4' }));
    fireEvent.change(screen.getByRole('slider', { name: 'hue' }), { target: { value: '222' } });
    fireEvent.click(screen.getByText('Add'));
    expect(screen.getByRole('button', { name: 'c5' })).toHaveAttribute('aria-current', 'true');
    expect(screen.queryByText('360')).toBeNull();
    expect(screen.getByRole('slider', { name: 'hue' })).toHaveValue('0');
  });
});

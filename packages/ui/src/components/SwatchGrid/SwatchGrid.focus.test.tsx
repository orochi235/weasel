import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { SwatchGrid, type SwatchGridOption } from './SwatchGrid';

const FOUR: SwatchGridOption[] = [
  { value: '#ff0000ff', label: 'Red' },
  { value: '#00ff00ff', label: 'Green' },
  { value: '#0000ffff', label: 'Blue' },
  { value: '#ffff00ff', label: 'Yellow' },
];

const stops = () => screen.getAllByRole('button').filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label'));

describe('SwatchGrid tab stop', () => {
  it('goes back to the current swatch once the focused one is removed', () => {
    const { rerender } = render(<SwatchGrid options={FOUR} value="#ff0000ff" onSelect={() => {}} columns={4} aria-label="Colors" />);
    act(() => screen.getByRole('button', { name: 'Green' }).focus());
    expect(stops()).toEqual(['Green']);
    rerender(<SwatchGrid options={FOUR.filter((o) => o.label !== 'Green')} value="#ff0000ff" onSelect={() => {}} columns={4} aria-label="Colors" />);
    expect(stops()).toEqual(['Red']);
  });

  it('follows the focused swatch when swatches before it are removed', () => {
    const { rerender } = render(<SwatchGrid options={FOUR} value="#ff0000ff" onSelect={() => {}} columns={4} aria-label="Colors" />);
    act(() => screen.getByRole('button', { name: 'Blue' }).focus());
    rerender(<SwatchGrid options={FOUR.slice(1)} value="#ff0000ff" onSelect={() => {}} columns={4} aria-label="Colors" />);
    expect(stops()).toEqual(['Blue']);
  });
});

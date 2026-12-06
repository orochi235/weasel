import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { arcShape } from '@weasel-js/geom';
import { Along } from '../Along';
import { SwatchGrid, type SwatchGridOption } from './SwatchGrid';

const OPTIONS: SwatchGridOption[] = [
  { value: '#ff0000ff', label: 'Red' },
  { value: '#00ff00ff', label: 'Green' },
  { value: '#0000ffff', label: 'Blue' },
];
const [RED, GREEN] = OPTIONS;
const swatch = (name: string) => screen.getByRole('button', { name });
const lastCall = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)?.[0];

describe('SwatchGrid onHoverChange', () => {
  it('reports null once the pointer leaves the swatch, though it stays over the grid', () => {
    const onHoverChange = vi.fn();
    render(<SwatchGrid options={OPTIONS} columns={2} onSelect={() => {}} onHoverChange={onHoverChange} aria-label="Colors" />);
    fireEvent.pointerOver(swatch('Blue'));
    fireEvent.pointerOut(swatch('Blue'), { relatedTarget: screen.getByRole('group', { name: 'Colors' }) });
    expect(lastCall(onHoverChange)).toBeNull();
  });

  it('goes back to the focused swatch when the pointer leaves', () => {
    const onHoverChange = vi.fn();
    render(<SwatchGrid options={OPTIONS} columns={3} onSelect={() => {}} onHoverChange={onHoverChange} aria-label="Colors" />);
    fireEvent.focus(swatch('Green'));
    fireEvent.pointerEnter(swatch('Red'));
    expect(lastCall(onHoverChange)).toBe(RED);
    fireEvent.pointerLeave(swatch('Red'));
    fireEvent.pointerLeave(screen.getByRole('group', { name: 'Colors' }));
    expect(lastCall(onHoverChange)).toBe(GREEN);
  });

  it('goes back to the swatch under the pointer when focus leaves', () => {
    const onHoverChange = vi.fn();
    render(<SwatchGrid options={OPTIONS} columns={3} onSelect={() => {}} onHoverChange={onHoverChange} aria-label="Colors" />);
    fireEvent.pointerEnter(swatch('Red'));
    fireEvent.focus(swatch('Green'));
    expect(lastCall(onHoverChange)).toBe(GREEN);
    fireEvent.blur(swatch('Green'), { relatedTarget: null });
    expect(lastCall(onHoverChange)).toBe(RED);
    fireEvent.pointerLeave(swatch('Red'));
    expect(lastCall(onHoverChange)).toBeNull();
  });

  it('on rings, reports null once the pointer moves off a swatch onto its ring', () => {
    const onHoverChange = vi.fn();
    const shape = arcShape({ center: { x: 200, y: 200 }, radius: 100, start: 270, end: 90 });
    render(<Along shape={shape}><SwatchGrid options={OPTIONS} columns={3} onSelect={() => {}} onHoverChange={onHoverChange} aria-label="Colors" /></Along>);
    fireEvent.pointerOver(swatch('Red'));
    expect(lastCall(onHoverChange)).toBe(RED);
    fireEvent.pointerOut(swatch('Red'), { relatedTarget: swatch('Red').parentElement });
    expect(lastCall(onHoverChange)).toBeNull();
  });
});

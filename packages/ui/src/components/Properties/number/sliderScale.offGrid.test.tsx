import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PropertyField } from '../PropertyField';
import { trackPlace } from './sliderScale';

describe('a linear track with a stop off its step grid', () => {
  const place = trackPlace(undefined, 0, 100, 10, [45]);

  it('runs along 0..1 at step any, so the stop is drawn where it is', () => {
    expect(place.step).toBe('any');
    expect(place.toInput(45)).toBeCloseTo(0.45, 12);
    expect(place.fromInput(place.toInput(45))).toBe(45);
    expect(place.fromInput(0.52)).toBe(50);
  });

  it('answers every key, landing on the stop and stepping off it', () => {
    expect(place.keyStep('ArrowUp', 40)).toBe(45);
    expect(place.keyStep('ArrowUp', 45)).toBe(55);
    expect(place.keyStep('ArrowDown', 50)).toBe(45);
    expect(place.keyStep('PageUp', 0)).toBe(45);
    expect(place.keyStep('Home', 45)).toBe(0);
    expect(place.keyStep('End', 45)).toBe(100);
  });

  it('mirrors Left and Right under rtl', () => {
    expect(place.keyStep('ArrowRight', 40, 'ltr')).toBe(45);
    expect(place.keyStep('ArrowLeft', 40, 'rtl')).toBe(45);
    expect(place.keyStep('ArrowRight', 50, 'rtl')).toBe(45);
  });

  it('leaves a track whose stops sit on the grid native', () => {
    const native = trackPlace(undefined, 0, 100, 10, [50]);
    expect(native.step).toBe(10);
    expect(native.keyStep('ArrowUp', 40)).toBeNull();
    expect(trackPlace(undefined, 0, 100, 10, undefined).step).toBe(10);
  });

  it('draws the thumb at the stop, and a drag released on it reports it', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<PropertyField kind="number" control="slider" label="Mix" value={45} min={0} max={100} step={10} stops={[45]} onInput={onInput} onChange={onChange} />);
    const track = screen.getByRole('slider') as HTMLInputElement;
    expect(track).toHaveAttribute('step', 'any');
    expect(Number(track.value)).toBeCloseTo(0.45, 12);
    fireEvent.input(track, { target: { value: '0.6' } });
    fireEvent.input(track, { target: { value: '0.45' } });
    expect(onInput).toHaveBeenLastCalledWith(45);
  });
});

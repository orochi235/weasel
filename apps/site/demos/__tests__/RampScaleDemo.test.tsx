import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RampScaleDemo } from '../RampScaleDemo';

const legend = () => [...screen.getByRole('group', { name: 'legend' }).querySelectorAll<HTMLElement>('[style*="--at"]')];
const placeOf = (label: string) => Number(legend().find((t) => t.textContent === label)!.style.getPropertyValue('--at'));
const shade = (value: string) => screen.getAllByText(value).find((el) => el.style.background)!.style.background;

describe('RampScaleDemo', () => {
  it('shades the values and places the legend ticks through the picked scale', () => {
    render(<RampScaleDemo />);
    expect(placeOf('100')).toBeCloseTo(2 / 3);
    const [start, middle] = ['1', '30'].map(shade);
    fireEvent.click(screen.getByRole('radio', { name: 'linearScale' }));
    expect(placeOf('200')).toBeCloseTo(199 / 999);
    expect(shade('1')).toBe(start);
    expect(shade('30')).not.toBe(middle);
  });
});

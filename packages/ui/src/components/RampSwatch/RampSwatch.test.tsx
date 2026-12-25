import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { RampSwatch } from './RampSwatch';

it('hands its gradient to the stylesheet and stays out of the accessibility tree', () => {
  const { container } = render(<RampSwatch ramp={{ stops: ['#000', '#fff'], interpolate: 'oklch' }} className="mine" />);
  const el = container.firstElementChild as HTMLElement;
  expect(el.style.getPropertyValue('--ramp')).toBe('linear-gradient(in oklch to right, #000, #fff)');
  expect(el).toHaveAttribute('aria-hidden', 'true');
  expect(el).toHaveClass('mine');
});

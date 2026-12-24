import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DEFAULT_MAX_ZOOM, DEFAULT_MIN_ZOOM } from '@weasel-js/core';
import { PerAxisZoomDemo } from '../PerAxisZoomDemo';

describe('PerAxisZoomDemo', () => {
  it('lets each axis slider reach every zoom the canvas and Fit can produce', () => {
    render(<PerAxisZoomDemo />);
    const sliders = screen.getAllByRole('slider');
    expect(sliders).toHaveLength(2);
    for (const thumb of sliders) {
      expect(Number(thumb.getAttribute('aria-valuemin'))).toBe(DEFAULT_MIN_ZOOM);
      expect(Number(thumb.getAttribute('aria-valuemax'))).toBe(DEFAULT_MAX_ZOOM);
    }
  });
});

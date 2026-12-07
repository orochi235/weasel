import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PlayheadReadout, type PlayheadTime } from './Transport';

const sized = (): string[] => {
  const sizer = screen.getByTestId('timeline-time').parentElement?.querySelector('[aria-hidden="true"]');
  return [...sizer!.children].map((c) => c.textContent ?? '');
};

describe('PlayheadReadout sizing', () => {
  it('sizes a custom reading that is widest between the ends', () => {
    const formatTime = ({ playhead, duration }: PlayheadTime) =>
      playhead <= 0 ? 'Start' : playhead >= duration ? 'End' : `Playing ${(playhead / 1000).toFixed(2)} of ${(duration / 1000).toFixed(2)} seconds`;
    render(<PlayheadReadout playhead={0} duration={12000} formatTime={formatTime} />);
    expect(sized()).toContain('Playing 6.00 of 12.00 seconds');
  });

  it('keeps the readings it sized for while mounted', () => {
    const { rerender } = render(<PlayheadReadout playhead={0} duration={100000} />);
    rerender(<PlayheadReadout playhead={0} duration={2000} />);
    expect(sized()).toContain('100.00s / 100.00s');
  });
});

import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Switch } from '@weasel-js/ui/components/Switch';

// Where the thumb sits is layout, which jsdom does not do.

afterEach(cleanup);

function trackAndThumb(): { track: DOMRect; thumb: DOMRect } {
  const label = screen.getByRole(/switch|checkbox/).closest('label')!;
  const track = [...label.querySelectorAll('span')].find((el) => el.firstElementChild?.tagName === 'SPAN' && !el.querySelector('input'))!;
  return { track: track.getBoundingClientRect(), thumb: track.firstElementChild!.getBoundingClientRect() };
}

/** Where the thumb sits along its track, from 0 at the left to 1 at the right. */
function thumbAt(): number {
  const { track, thumb } = trackAndThumb();
  return Math.round((thumb.left - track.left) / (track.width - thumb.width));
}

/** The room between the thumb and each edge of the track, in px. */
function gaps(): { top: number; bottom: number; left: number; right: number } {
  const { track, thumb } = trackAndThumb();
  return { top: thumb.top - track.top, bottom: track.bottom - thumb.bottom, left: thumb.left - track.left, right: track.right - thumb.right };
}

describe('Switch thumb', () => {
  for (const dir of ['ltr', 'rtl'] as const) {
    it(`sits at the inline start off and moves to the inline end on, in ${dir}`, async () => {
      const start = dir === 'ltr' ? 0 : 1;
      const { rerender } = render(<div dir={dir}><Switch isSelected={false}>Wifi</Switch></div>);
      await expect.poll(thumbAt).toBe(start);
      rerender(<div dir={dir}><Switch isSelected>Wifi</Switch></div>);
      await expect.poll(thumbAt).toBe(1 - start);
    });
  }

  it('moves across the track under a direction set only in CSS', async () => {
    const { rerender } = render(<div style={{ direction: 'rtl' }}><Switch isSelected={false}>Wifi</Switch></div>);
    await expect.poll(thumbAt).toBe(1);
    rerender(<div style={{ direction: 'rtl' }}><Switch isSelected>Wifi</Switch></div>);
    await expect.poll(thumbAt).toBe(0);
    rerender(<div style={{ direction: 'rtl' }}><Switch indeterminate>Wifi</Switch></div>);
    await expect.poll(() => { const g = gaps(); return g.left - g.right; }).toBe(0);
  });

  it('leaves the same room on every side, off, on, and mixed', async () => {
    const { rerender } = render(<Switch isSelected={false}>Wifi</Switch>);
    await expect.poll(() => { const g = gaps(); return [g.top - g.bottom, g.left - g.top]; }).toEqual([0, 0]);
    rerender(<Switch isSelected>Wifi</Switch>);
    await expect.poll(() => { const g = gaps(); return [g.top - g.bottom, g.right - g.top]; }).toEqual([0, 0]);
    rerender(<Switch indeterminate>Wifi</Switch>);
    await expect.poll(() => { const g = gaps(); return g.left - g.right; }).toBe(0);
  });
});

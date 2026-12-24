import { describe, expect, it, vi } from 'vitest';
import { createPortal } from 'react-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { Slider } from './Slider';
import type { SliderProps } from './types';

const cb = () => ({ onChange: vi.fn(), onRemoveThumb: vi.fn(() => true) });

/** A slider whose one thumb draws `content`, which React nests in the thumb. */
function around(content: () => React.ReactNode, props: Partial<SliderProps>) {
  return render(<Slider aria-label="Outer" min={0} max={100} step={1} thumbs={[{ value: 50 }]} thumbShape={{ render: content }} {...props} />);
}

describe('an event from what a custom thumb draws', () => {
  it.each([true, false])('belongs to the slider drawn there, whether or not that one removes thumbs (%s)', (removes) => {
    const outer = cb();
    const inner = cb();
    around(() => (
      <Slider aria-label="Inner" min={0} max={10} step={1} thumbs={[{ value: 5 }]} onChange={inner.onChange} onRemoveThumb={removes ? inner.onRemoveThumb : undefined} />
    ), outer);
    const thumb = screen.getByRole('slider', { name: 'Inner' });
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(inner.onChange).toHaveBeenLastCalledWith([{ value: 6 }]);
    // Not canceled, the browser's own menu opens.
    expect(fireEvent.contextMenu(thumb, { button: 2 })).toBe(!removes);
    expect(inner.onRemoveThumb).toHaveBeenCalledTimes(removes ? 1 : 0);
    expect(outer.onChange).not.toHaveBeenCalled();
    expect(outer.onRemoveThumb).not.toHaveBeenCalled();
  });

  it('is left alone from a portal', () => {
    const outer = cb();
    around(() => createPortal(<button>Menu</button>, document.body), outer);
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(fireEvent.contextMenu(button, { button: 2 })).toBe(true);
    expect(fireEvent.keyDown(button, { key: 'ArrowRight' })).toBe(true);
    expect(outer.onRemoveThumb).not.toHaveBeenCalled();
    expect(outer.onChange).not.toHaveBeenCalled();
  });
});

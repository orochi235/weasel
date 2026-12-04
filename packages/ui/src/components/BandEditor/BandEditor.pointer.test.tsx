import { describe, it, expect, vi, beforeAll } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { Band } from '@weasel-js/quantity';
import { BandEditor } from './BandEditor';

const BANDS: Band<string>[] = [{ from: 0, data: 'a' }, { from: 20, data: 'b' }, { from: 60, data: 'c' }];

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 40, width: 400, height: 40, toJSON: () => {} } as DOMRect;
  };
});

/** A `contextmenu` from `pointerType`, as Chrome fires it, a long touch included. */
function contextMenu(el: Element, pointerType: string): void {
  const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
  Object.defineProperty(ev, 'pointerType', { value: pointerType });
  fireEvent(el, ev);
}

describe('a long touch on a band', () => {
  it('leaves its lock alone, though the browser fires contextmenu for it', () => {
    const onChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={onChange} onRangeChange={vi.fn()} />,
    );
    const band = container.querySelector('[data-band-index="1"]')!;
    contextMenu(band, 'touch');
    expect(onChange).not.toHaveBeenCalled();
    contextMenu(band, 'mouse');
    expect(onChange).toHaveBeenCalledOnce();
  });
});

import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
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

afterEach(() => { vi.restoreAllMocks(); });

describe('a Ctrl+click on a Mac, the secondary click there', () => {
  it('neither splits from the ruler nor selects a band', () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const onChange = vi.fn();
    const onSelectionChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" selectedIndex={0} onChange={onChange} onSelectionChange={onSelectionChange} />,
    );
    fireEvent.pointerDown(container.querySelector('[data-band-ruler]')!, { clientX: 40, clientY: 5, button: 0, ctrlKey: true });
    fireEvent.pointerUp(container.querySelector('[data-band-ruler]')!, { clientX: 40, clientY: 5, button: 0, ctrlKey: true });
    fireEvent.pointerDown(container.querySelector('[data-band-index="2"]')!, { clientX: 300, clientY: 20, button: 0, ctrlKey: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(onSelectionChange).not.toHaveBeenCalled();
  });
});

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

describe('a ruler click near a tick', () => {
  it('splits on the tick, as a seam dragged there lands on it, unless alt is held', () => {
    const onChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" ticks={[{ at: 40 }]} onChange={onChange} />,
    );
    const ruler = container.querySelector('[data-band-ruler]')!;
    // 162px of the 400px track is 40.5, two pixels off the tick at 40.
    fireEvent.pointerDown(ruler, { clientX: 162, clientY: 5, button: 0 });
    fireEvent.pointerUp(ruler, { clientX: 162, clientY: 5, button: 0 });
    expect(onChange.mock.calls[0]![0].map((b: Band<string>) => b.from)).toEqual([0, 20, 40, 60]);
    fireEvent.pointerDown(ruler, { clientX: 162, clientY: 5, button: 0, altKey: true });
    fireEvent.pointerUp(ruler, { clientX: 162, clientY: 5, button: 0, altKey: true });
    expect(onChange.mock.calls[1]![0].map((b: Band<string>) => b.from)).toEqual([0, 20, 40.5, 60]);
  });
});

it.each(['cancel', 'escape', 'drag'])('keeps the bands when a ruler press ends with %s', (ending) => {
  const onChange = vi.fn();
  const { container } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={onChange} />);
  const ruler = container.querySelector('[data-band-ruler]')!;
  fireEvent.pointerDown(ruler, { clientX: 40, clientY: 5, pointerId: 1, button: 0 });
  expect(onChange).not.toHaveBeenCalled();
  if (ending === 'cancel') fireEvent.pointerCancel(document, { pointerId: 1 });
  else if (ending === 'escape') fireEvent.keyDown(document, { key: 'Escape' });
  else {
    fireEvent.pointerMove(document, { clientX: 140, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 140, clientY: 50, pointerId: 1 });
  }
  expect(onChange).not.toHaveBeenCalled();
});

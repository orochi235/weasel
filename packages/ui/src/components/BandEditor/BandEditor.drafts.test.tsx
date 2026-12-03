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

/** `x` is a client coordinate; the stubbed track runs 0…400. */
function drag(el: Element, x: number, moves: number[]): void {
  fireEvent.pointerDown(el, { clientX: x, clientY: 20, button: 0 });
  for (const to of moves) fireEvent.pointerMove(document, { clientX: to, clientY: 20 });
  fireEvent.pointerUp(document, { clientX: moves.at(-1) ?? x, clientY: 20 });
}

describe('a drag released where it started', () => {
  it('drops its draft, so the editor draws value and takes the pointer again', () => {
    const onChange = vi.fn();
    const { container, rerender } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={onChange} />);
    const root = container.querySelector<HTMLElement>('[role="group"]')!;
    drag(container.querySelector('[role="slider"]')!, 80, [160, 80]);
    expect(onChange).not.toHaveBeenCalled();
    expect(root.hasAttribute('data-dragging')).toBe(false);
    expect(container.querySelectorAll('[data-band-ghost]')).toHaveLength(0);
    rerender(<BandEditor value={[BANDS[0]!, { from: 30, data: 'b' }, BANDS[2]!]} min={0} max={100} scale="linear" onChange={onChange} />);
    expect(container.querySelector('[role="slider"]')!.getAttribute('aria-valuenow')).toBe('30');
  });

  it('drops a band body drag\'s draft too', () => {
    const { container } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={vi.fn()} />);
    drag(container.querySelector('[data-band-index="1"]')!, 120, [140, 120]);
    expect(container.querySelector('[role="group"]')!.hasAttribute('data-dragging')).toBe(false);
  });
});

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

  it('stays marked dragging while back at its start, until it is released', () => {
    const { container } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={vi.fn()} />);
    const root = container.querySelector<HTMLElement>('[role="group"]')!;
    fireEvent.pointerDown(container.querySelector('[role="slider"]')!, { clientX: 80, clientY: 20, button: 0 });
    fireEvent.pointerMove(document, { clientX: 160, clientY: 20 });
    fireEvent.pointerMove(document, { clientX: 80, clientY: 20 });
    expect(root.getAttribute('data-dragging')).toBe('seam');
    fireEvent.pointerUp(document, { clientX: 80, clientY: 20 });
    expect(root.hasAttribute('data-dragging')).toBe(false);
  });

  it('drops a band body drag\'s draft too', () => {
    const { container } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={vi.fn()} />);
    drag(container.querySelector('[data-band-index="1"]')!, 120, [140, 120]);
    expect(container.querySelector('[role="group"]')!.hasAttribute('data-dragging')).toBe(false);
  });
});

describe('a seam drag and an edge drag at once', () => {
  const touch = (pointerId: number, clientX: number) => ({ clientX, clientY: 20, button: 0, pointerId, pointerType: 'touch' });
  const setup = () => {
    const calls = { onInput: vi.fn(), onChange: vi.fn(), onRangeInput: vi.fn(), onRangeChange: vi.fn() };
    const { container } = render(<BandEditor value={BANDS} min={0} max={100} limits={[0, 200]} scale="linear" {...calls} />);
    return {
      ...calls,
      seam: container.querySelector('[data-band-strip] [role="slider"]')!,
      edge: container.querySelector('[data-range-edge="max"]')!,
    };
  };

  it('leaves the seam still while an edge drag holds the draft', () => {
    const { seam, edge, onInput, onChange, onRangeChange } = setup();
    fireEvent.pointerDown(edge, touch(1, 400));
    fireEvent.pointerDown(seam, touch(2, 80));
    fireEvent.pointerMove(document, touch(2, 120));
    fireEvent.pointerMove(document, touch(1, 360));
    fireEvent.pointerUp(document, touch(2, 120));
    fireEvent.pointerUp(document, touch(1, 360));
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onRangeChange).toHaveBeenCalledTimes(1);
  });

  it('starts no edge drag while a seam drag holds the draft', () => {
    const { seam, edge, onRangeInput, onRangeChange, onChange } = setup();
    fireEvent.pointerDown(seam, touch(1, 80));
    fireEvent.pointerMove(document, touch(1, 120));
    fireEvent.pointerDown(edge, touch(2, 400));
    fireEvent.pointerMove(document, touch(2, 360));
    fireEvent.pointerUp(document, touch(2, 360));
    fireEvent.pointerUp(document, touch(1, 120));
    expect(onRangeInput).not.toHaveBeenCalled();
    expect(onRangeChange).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('a caller that owns the preview', () => {
  it('sees its own value drawn during a seam drag, not the pointer', () => {
    const { container } = render(<BandEditor value={BANDS} min={0} max={100} scale="linear" onInput={vi.fn()} onChange={vi.fn()} />);
    const seam = container.querySelector<HTMLElement>('[role="slider"]')!;
    fireEvent.pointerDown(seam, { clientX: 80, clientY: 20, button: 0 });
    fireEvent.pointerMove(document, { clientX: 160, clientY: 20 });
    expect(seam.style.left).toBe('20%');
  });

  it('sees its own range drawn during an edge drag, not the pointer', () => {
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} scale="linear" onChange={vi.fn()} onRangeInput={vi.fn()} onRangeChange={vi.fn()} />,
    );
    const max = container.querySelector<HTMLElement>('[data-range-edge="max"]')!;
    fireEvent.pointerDown(max, { clientX: 400, clientY: 20, button: 0 });
    fireEvent.pointerMove(document, { clientX: 200, clientY: 20 });
    expect(max.style.getPropertyValue('--be-at')).toBe('100%');
  });
});

describe('a band key pressed mid-drag', () => {
  const setup = () => {
    const onChange = vi.fn();
    const onRangeChange = vi.fn();
    const { container } = render(
      <BandEditor value={BANDS} min={0} max={100} limits={[0, 200]} scale="linear" selectedIndex={1} onChange={onChange} onRangeChange={onRangeChange} />,
    );
    const root = container.querySelector('[role="group"]')!;
    return { onChange, onRangeChange, root, seam: container.querySelector('[data-band-strip] [role="slider"]')!, edge: container.querySelector('[data-range-edge="max"]')! };
  };

  it('edits nothing during a seam drag, whose commit would undo it', () => {
    const { onChange, root, seam } = setup();
    fireEvent.pointerDown(seam, { clientX: 80, clientY: 20, button: 0 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 20 });
    for (const key of ['l', 's', 'x']) fireEvent.keyDown(root, { key });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 120, clientY: 20 });
    expect(onChange.mock.calls).toEqual([[[BANDS[0], { from: 30, data: 'b' }, BANDS[2]]]]);
  });

  it('edits nothing during an edge drag either', () => {
    const { onChange, root, edge } = setup();
    fireEvent.pointerDown(edge, { clientX: 400, clientY: 20, button: 0 });
    fireEvent.keyDown(root, { key: 'l' });
    fireEvent.keyDown(root, { key: 's' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 400, clientY: 20 });
  });
});

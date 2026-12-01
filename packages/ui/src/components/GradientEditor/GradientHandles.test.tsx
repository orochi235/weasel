import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import type { GradientPaint } from '@weasel-js/paint';
import { GradientHandles } from './GradientHandles';
import { handleHalf } from '../../handles';

const STOPS = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

/** A 2× zoom panned by (10, 20) — enough that a bug confusing gradient
 *  space with overlay pixels cannot pass. */
const toScreen = (p: { x: number; y: number }) => ({ x: p.x * 2 + 10, y: p.y * 2 + 20 });
const toLocal = (p: { x: number; y: number }) => ({ x: (p.x - 10) / 2, y: (p.y - 20) / 2 });

beforeAll(() => {
  // jsdom implements neither pointer capture nor SVG layout.
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => {} } as DOMRect;
  };
});

function drag(label: string, to: { x: number; y: number }): void {
  const handle = screen.getByLabelText(label);
  const at = { clientX: Number(handle.getAttribute('cx')), clientY: Number(handle.getAttribute('cy')) };
  fireEvent.pointerDown(handle, { ...at, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
}

describe('GradientHandles', () => {
  const linear: GradientPaint = {
    kind: 'linear-gradient',
    from: { x: 0, y: 0 },
    to: { x: 50, y: 0 },
    stops: STOPS,
    units: 'local',
  };

  it('positions linear endpoints through toScreen', () => {
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={() => {}} width={400} height={300} />);
    expect(screen.getByLabelText('Gradient start')).toHaveAttribute('cx', '10');
    expect(screen.getByLabelText('Gradient end')).toHaveAttribute('cx', '110');
  });

  it('sizes its handles from the handle-size token a mesh corner uses', () => {
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={() => {}} width={400} height={300} />);
    for (const label of ['Gradient start', 'Gradient end']) {
      expect(Number(screen.getByLabelText(label).getAttribute('r'))).toBe(handleHalf('--wzl-handle-size-lg'));
    }
  });

  it('keeps a linear endpoint dropped on the other one pixel apart, along the line it had', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    drag('Gradient end', { x: 10, y: 20 });
    // One overlay pixel is half a unit under the 2× zoom.
    expect(onChange.mock.calls[0][0]).toMatchObject({ from: { x: 0, y: 0 }, to: { x: 0.5, y: 0 } });
  });

  it('maps a dragged endpoint back into gradient space', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    drag('Gradient end', { x: 210, y: 120 });

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({
      kind: 'linear-gradient',
      from: { x: 0, y: 0 },
      to: { x: 100, y: 50 },
      units: 'local',
    });
  });

  it('moves a handle by how far the pointer moved, wherever on the handle it was grabbed', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    // The start handle is centered on overlay (10, 20); this press is 5px right of center.
    fireEvent.pointerDown(handle, { clientX: 15, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 17, clientY: 20, pointerId: 1 });
    expect(onInput.mock.calls[0][0]).toMatchObject({ from: { x: 1, y: 0 } });
    fireEvent.pointerUp(handle, { clientX: 17, clientY: 20, pointerId: 1 });
    expect(onChange.mock.calls[0][0]).toMatchObject({ from: { x: 1, y: 0 } });
  });

  it('writes nothing when a handle is pressed and released without moving', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    expect(onInput).not.toHaveBeenCalled();
  });

  it('restores the preview instead of committing when the pointer is canceled', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    fireEvent.pointerCancel(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    // Last live value puts the endpoint back at its pre-drag position.
    expect(onInput.mock.calls.at(-1)![0]).toMatchObject({ from: { x: 0, y: 0 } });
  });

  it('says a drag was canceled, after putting the preview back', () => {
    const calls: string[] = [];
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={() => calls.push('input')} onChange={() => calls.push('change')} onCancel={() => calls.push('cancel')} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    fireEvent.pointerCancel(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    expect(calls.slice(-2)).toEqual(['input', 'cancel']);
    expect(calls).not.toContain('change');
  });

  it('cancels a drag on Escape, after putting the preview back', () => {
    const calls: string[] = [];
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={() => calls.push('input')} onChange={() => calls.push('change')} onCancel={() => calls.push('cancel')} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    fireEvent.keyDown(handle, { key: 'Escape' });
    fireEvent.pointerUp(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    expect(calls.slice(-2)).toEqual(['input', 'cancel']);
    expect(calls).not.toContain('change');
  });

  it('reports nothing for an Escaped drag on a read-only overlay', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} onCancel={onCancel} readOnly readOnlyReason="Locked" width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(onInput).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('ignores an arrow key during a drag, so Escape still restores where the drag began', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();
    expect(onInput.mock.calls.at(-1)![0]).toEqual(linear);
  });

  it('ignores an arrow key on one handle while another is dragged', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const end = screen.getByLabelText('Gradient end');
    const start = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(end, { clientX: 110, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(end, { clientX: 200, clientY: 120, pointerId: 1 });
    fireEvent.keyDown(start, { key: 'ArrowRight' });
    fireEvent.keyDown(start, { key: 'Escape' });
    expect(onChange).not.toHaveBeenCalled();
    expect(onInput.mock.calls.at(-1)![0]).toEqual(linear);
  });

  it('focuses a pressed handle, so the arrow keys after a drag move that handle', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    screen.getByLabelText('Gradient start').focus();
    drag('Gradient end', { x: 130, y: 20 });
    expect(screen.getByLabelText('Gradient end')).toHaveFocus();
  });

  it('draws a commit-only caller\'s drag, and commits it once', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    const at = handle.getAttribute('cx');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    expect(screen.getByLabelText('Gradient start').getAttribute('cx')).not.toBe(at);
    fireEvent.pointerUp(handle, { clientX: 90, clientY: 120, pointerId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('moves a focused handle with the arrow keys', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    expect(handle).toHaveAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    // One overlay pixel right, mapped back through the 2× transform.
    expect(onChange.mock.calls[0][0]).toMatchObject({ from: { x: 0.5, y: 0 } });
    fireEvent.keyDown(handle, { key: 'ArrowDown', shiftKey: true });
    expect(onChange.mock.calls[1][0]).toMatchObject({ from: { x: 0, y: 5 } });
  });

  it('previews during the drag and commits once at the end', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient start');
    fireEvent.pointerDown(handle, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 30, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 50, clientY: 60, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(2);
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.pointerUp(handle, { clientX: 50, clientY: 60, pointerId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
    // Commits where the drag ended, not where the gradient started.
    expect(onChange.mock.calls[0][0]).toMatchObject({ from: { x: 20, y: 20 } });
  });

  const radial: GradientPaint = {
    kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 25, stops: STOPS,
  };

  it('derives a radial radius from the distance dragged, in gradient space', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={radial} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    // Screen (230, 120) is local (110, 50) — 60 from the center at (50, 50).
    drag('Gradient radius', { x: 230, y: 120 });
    expect(onChange.mock.calls[0][0]).toMatchObject({ kind: 'radial-gradient', radius: 60 });
  });

  it('never commits a zero radius, which would divide by zero in the shader', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={radial} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    // Drop the radius handle exactly on the center.
    drag('Gradient radius', { x: 110, y: 120 });
    expect(onChange.mock.calls[0][0].radius).toBeGreaterThan(0);
  });

  const conic: GradientPaint = {
    kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: 0, stops: STOPS,
  };

  it('derives a conic angle from the arm direction', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={conic} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    // Screen (110, 220) is local (50, 100) — straight below the center.
    drag('Gradient angle', { x: 110, y: 220 });
    expect(onChange.mock.calls[0][0].angle).toBeCloseTo(Math.PI / 2);
  });

  it('renders only the handles its kind has', () => {
    const { rerender } = render(
      <GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onChange={() => {}} width={400} height={300} />,
    );
    expect(screen.queryByLabelText('Gradient radius')).not.toBeInTheDocument();

    rerender(<GradientHandles value={radial} toScreen={toScreen} toLocal={toLocal} onChange={() => {}} width={400} height={300} />);
    expect(screen.getByLabelText('Gradient radius')).toBeInTheDocument();
    expect(screen.queryByLabelText('Gradient start')).not.toBeInTheDocument();
  });
  it("keeps a commit-only drag's draft over a paint the consumer rebuilds as it re-renders", () => {
    let rerender = () => {};
    function Host() {
      const [, setTick] = useState(0);
      rerender = () => setTick((t) => t + 1);
      return <GradientHandles value={{ ...linear }} toScreen={toScreen} toLocal={toLocal} onChange={() => {}} width={400} height={300} />;
    }
    render(<Host />);
    const handle = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(handle, { clientX: 110, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 210, clientY: 120, pointerId: 1 });
    expect(screen.getByLabelText('Gradient end')).toHaveAttribute('cx', '210');
    act(() => rerender());
    expect(screen.getByLabelText('Gradient end')).toHaveAttribute('cx', '210');
  });
});

describe('GradientHandles edits', () => {
  const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: (3 * Math.PI) / 2, stops: STOPS };
  const radial: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 25, stops: STOPS };

  function press(label: string): HTMLElement {
    const handle = screen.getByLabelText(label);
    fireEvent.pointerDown(handle, { clientX: Number(handle.getAttribute('cx')), clientY: Number(handle.getAttribute('cy')), pointerId: 1 });
    return handle;
  }

  it('sends a canceled drag back to the exact value it began from', () => {
    const onInput = vi.fn();
    render(<GradientHandles value={conic} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} width={400} height={300} />);
    const handle = press('Gradient angle');
    fireEvent.pointerMove(handle, { clientX: 300, clientY: 20, pointerId: 1 });
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(onInput.mock.calls.at(-1)![0]).toEqual(conic);
  });

  it('sends nothing to onInput for a press canceled before it moved', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<GradientHandles value={conic} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} onCancel={onCancel} width={400} height={300} />);
    fireEvent.keyDown(press('Gradient angle'), { key: 'Escape' });
    expect(onInput).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  const linear: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, stops: STOPS, units: 'local' };

  it('cancels a previewed drag released where it began, rather than ending it with no word', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} onCancel={onCancel} width={400} height={300} />);
    const handle = press('Gradient end');
    fireEvent.pointerMove(handle, { clientX: 200, clientY: 60, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 110, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 110, clientY: 20, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onInput.mock.calls.at(-1)![0]).toEqual(linear);
  });

  it('cancels a press that previewed without moving the handle', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<GradientHandles value={linear} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} onCancel={onCancel} width={400} height={300} />);
    const handle = press('Gradient end');
    fireEvent.pointerMove(handle, { clientX: 110, clientY: 20, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 110, clientY: 20, pointerId: 1 });
    expect(onInput).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('lets a radius be dragged below one gradient unit', () => {
    const onChange = vi.fn();
    const small: GradientPaint = { ...radial, center: { x: 0, y: 0 }, radius: 0.4 };
    render(<GradientHandles value={small} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    drag('Gradient radius', { x: 11.6, y: 20 });
    expect(onChange.mock.calls[0][0].radius).toBeCloseTo(0.8);
  });

  it('grows the radius on Up and Right, and shrinks it on Down and Left', () => {
    const radii: number[] = [];
    render(<GradientHandles value={radial} toScreen={toScreen} toLocal={toLocal} onChange={(next) => radii.push((next as { radius: number }).radius)} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient radius');
    for (const key of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) fireEvent.keyDown(handle, { key });
    expect(radii.map((r) => Math.sign(r - 25))).toEqual([1, 1, -1, -1]);
  });

  it('commits nothing for an arrow key that leaves the radius where it was', () => {
    const onChange = vi.fn();
    const floor: GradientPaint = { ...radial, radius: 0.5 };
    render(<GradientHandles value={floor} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    fireEvent.keyDown(screen.getByLabelText('Gradient radius'), { key: 'ArrowLeft' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('turns the conic angle on every arrow key', () => {
    const onChange = vi.fn();
    const flat: GradientPaint = { ...conic, angle: 0 };
    render(<GradientHandles value={flat} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    const handle = screen.getByLabelText('Gradient angle');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(onChange.mock.calls.map(([next]) => Math.sign(next.angle))).toEqual([1, -1]);
  });

  it('draws the conic arm the same length on screen at any zoom', () => {
    const tipDistance = (zoom: number): number => {
      const view = (p: { x: number; y: number }) => ({ x: p.x * zoom + 200, y: p.y * zoom + 150 });
      const back = (p: { x: number; y: number }) => ({ x: (p.x - 200) / zoom, y: (p.y - 150) / zoom });
      const { unmount } = render(<GradientHandles value={{ ...conic, center: { x: 0, y: 0 }, angle: 0 }} toScreen={view} toLocal={back} onChange={() => {}} width={400} height={300} />);
      const tip = Number(screen.getByLabelText('Gradient angle').getAttribute('cx')) - 200;
      unmount();
      return tip;
    };
    expect(tipDistance(0.05)).toBeCloseTo(tipDistance(20));
    expect(tipDistance(0.05)).toBeGreaterThan(20);
  });

  it('draws the radius guide through the transform, as an ellipse under an anisotropic one', () => {
    const stretch = (p: { x: number; y: number }) => ({ x: p.x * 2, y: p.y });
    const back = (p: { x: number; y: number }) => ({ x: p.x / 2, y: p.y });
    const { container } = render(<GradientHandles value={{ ...radial, center: { x: 100, y: 100 }, radius: 20 }} toScreen={stretch} toLocal={back} onChange={() => {}} width={400} height={300} />);
    const d = container.querySelector('path')!.getAttribute('d')!;
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(80, 0);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(40, 0);
  });
});

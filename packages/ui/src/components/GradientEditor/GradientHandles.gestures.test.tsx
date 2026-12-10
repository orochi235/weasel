import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { GradientPaint } from '@weasel-js/paint';
import { GradientHandles } from './GradientHandles';

const STOPS = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];
const toScreen = (p: { x: number; y: number }) => ({ x: p.x * 2 + 10, y: p.y * 2 + 20 });
const toLocal = (p: { x: number; y: number }) => ({ x: (p.x - 10) / 2, y: (p.y - 20) / 2 });
const LINEAR: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, stops: STOPS, units: 'local' };

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => {} } as DOMRect;
  };
});

function press(label: string, pointerId: number): HTMLElement {
  const handle = screen.getByLabelText(label);
  fireEvent.pointerDown(handle, { clientX: Number(handle.getAttribute('cx')), clientY: Number(handle.getAttribute('cy')), pointerId });
  return handle;
}

describe('GradientHandles drags at once', () => {
  it('puts both handles back when two drags at once are canceled', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    render(<GradientHandles value={LINEAR} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} onCancel={onCancel} width={400} height={300} />);
    const start = press('Gradient start', 1);
    fireEvent.pointerMove(start, { clientX: 30, clientY: 60, pointerId: 1 });
    const end = press('Gradient end', 2);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 2 });
    fireEvent.keyDown(end, { key: 'Escape' });
    expect(onInput.mock.calls.at(-1)![0]).toEqual(LINEAR);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('commits two overlapping drags once, when the last of them ends', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={LINEAR} toScreen={toScreen} toLocal={toLocal} onInput={() => {}} onChange={onChange} width={400} height={300} />);
    const start = press('Gradient start', 1);
    fireEvent.pointerMove(start, { clientX: 30, clientY: 60, pointerId: 1 });
    const end = press('Gradient end', 2);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 2 });
    fireEvent.pointerUp(start, { clientX: 30, clientY: 60, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(end, { clientX: 150, clientY: 80, pointerId: 2 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({ to: { x: 70, y: 30 } });
  });
});

describe('GradientHandles held mid-drag', () => {
  it('cancels the drag a hold interrupts, and lets the arrow keys work once it lifts', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const at = (disabled: boolean) => (
      <GradientHandles value={LINEAR} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} onCancel={onCancel} disabled={disabled} width={400} height={300} />
    );
    const { rerender } = render(at(false));
    const end = press('Gradient end', 1);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 1 });
    rerender(at(true));
    expect(onInput.mock.calls.at(-1)![0]).toEqual(LINEAR);
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(end, { clientX: 150, clientY: 80, pointerId: 1 });
    rerender(at(false));
    fireEvent.keyDown(screen.getByLabelText('Gradient start'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('GradientHandles radius keys', () => {
  it.each([4, 5, 8])('shrinks a %d px radius to its floor on Shift+ArrowDown, never past the center', (px) => {
    const onChange = vi.fn();
    const radial: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: px / 2, stops: STOPS };
    render(<GradientHandles value={radial} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    fireEvent.keyDown(screen.getByLabelText('Gradient radius'), { key: 'ArrowDown', shiftKey: true });
    // The floor is one overlay pixel, half a unit under the 2× zoom.
    expect(onChange.mock.calls[0][0].radius).toBe(0.5);
  });
});

function drag(label: string, to: { x: number; y: number }): void {
  const handle = press(label, 1);
  fireEvent.pointerMove(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
}

describe('GradientHandles conic arm', () => {
  it('keeps the angle when the arm is dropped on the center', () => {
    const onChange = vi.fn();
    const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: Math.PI / 2, stops: STOPS };
    render(<GradientHandles value={conic} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    drag('Gradient angle', toScreen(conic.center));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('GradientHandles under a transform that stretches one axis', () => {
  // Gradient +x runs down the screen at half scale, so one screen pixel along it is two gradient units.
  const turned = (p: { x: number; y: number }) => ({ x: 200 - p.y, y: p.x / 2 + 20 });
  const unturned = (p: { x: number; y: number }) => ({ x: 2 * (p.y - 20), y: 200 - p.x });

  it('holds a radius dragged onto the center one screen pixel long along its arm', () => {
    const onChange = vi.fn();
    const radial: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 10, stops: STOPS };
    render(<GradientHandles value={radial} toScreen={turned} toLocal={unturned} onChange={onChange} width={400} height={300} />);
    drag('Gradient radius', turned(radial.center));
    expect(onChange.mock.calls[0][0].radius).toBeCloseTo(2);
  });

  it('holds a linear end dragged onto the start one screen pixel off it along the gradient', () => {
    const onChange = vi.fn();
    render(<GradientHandles value={LINEAR} toScreen={turned} toLocal={unturned} onChange={onChange} width={400} height={300} />);
    drag('Gradient end', turned(LINEAR.from));
    expect(onChange.mock.calls[0][0].to.x).toBeCloseTo(2);
    expect(onChange.mock.calls[0][0].to.y).toBeCloseTo(0);
  });
});

describe('GradientHandles switched to another kind mid-drag', () => {
  it('ends the drag with no commit, and Escape puts nothing back', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const onCancel = vi.fn();
    const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 1, stops: STOPS };
    const at = (value: GradientPaint) => (
      <GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} onCancel={onCancel} width={400} height={300} />
    );
    const { rerender } = render(at(LINEAR));
    const end = press('Gradient end', 1);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 1 });
    rerender(at(conic));
    expect(onCancel).toHaveBeenCalledTimes(1);
    onInput.mockClear();
    fireEvent.pointerMove(end, { clientX: 160, clientY: 90, pointerId: 1 });
    fireEvent.keyDown(end, { key: 'Escape' });
    fireEvent.pointerUp(end, { clientX: 160, clientY: 90, pointerId: 1 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});

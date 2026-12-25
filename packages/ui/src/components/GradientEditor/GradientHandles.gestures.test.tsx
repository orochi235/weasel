import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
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
  it('moves one handle at a time: a second finger on the other neither moves nor focuses it', () => {
    const onInput = vi.fn();
    render(<GradientHandles value={LINEAR} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} width={400} height={300} />);
    const start = press('Gradient start', 1);
    fireEvent.pointerMove(start, { clientX: 30, clientY: 60, pointerId: 1 });
    const end = press('Gradient end', 2);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 2 });
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(start).toHaveFocus();
  });
});

describe('GradientHandles held mid-drag', () => {
  it('takes the arrow keys again once the hold lifts', () => {
    const onChange = vi.fn();
    const at = (disabled: boolean) => (
      <GradientHandles value={LINEAR} toScreen={toScreen} toLocal={toLocal} onChange={onChange} disabled={disabled} width={400} height={300} />
    );
    const { rerender } = render(at(false));
    const end = press('Gradient end', 1);
    fireEvent.pointerMove(end, { clientX: 150, clientY: 80, pointerId: 1 });
    rerender(at(true));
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

  it('keeps the angle the drag reached when the arm is then dropped on the center', () => {
    const onChange = vi.fn();
    const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: 0, stops: STOPS };
    render(<GradientHandles value={conic} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
    const arm = press('Gradient angle', 1);
    const center = toScreen(conic.center);
    fireEvent.pointerMove(arm, { clientX: center.x, clientY: center.y + 60, pointerId: 1 });
    fireEvent.pointerMove(arm, { clientX: center.x, clientY: center.y, pointerId: 1 });
    fireEvent.pointerUp(arm, { clientX: center.x, clientY: center.y, pointerId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].angle).toBeCloseTo(Math.PI / 2);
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
  it('ends a center drag though the new kind has a center too', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    const radial: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 10, stops: STOPS };
    const conic: GradientPaint = { kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: 1, stops: STOPS };
    const at = (value: GradientPaint) => (
      <GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} onCancel={onCancel} width={400} height={300} />
    );
    const { rerender } = render(at(radial));
    const center = press('Gradient center', 1);
    fireEvent.pointerMove(center, { clientX: 150, clientY: 80, pointerId: 1 });
    rerender(at(conic));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.pointerMove(center, { clientX: 160, clientY: 90, pointerId: 1 });
    expect(onInput).toHaveBeenCalledTimes(1);
  });
});

describe.each([1, 0.1])('gradient +x rotated and scaled by %s', (scale) => {
  const project = ({ x, y }: { x: number; y: number }) => ({ x: -10 * y, y: scale * x });
  const invert = ({ x, y }: { x: number; y: number }) => ({ x: y / scale, y: -x / 10 });

  it('separates coincident linear endpoints by one projected pixel', () => {
    const onChange = vi.fn();
    const value = { ...LINEAR, to: LINEAR.from };
    render(<GradientHandles value={value} toScreen={project} toLocal={invert} onChange={onChange} width={400} height={300} />);
    const end = press('Gradient end', 1);
    fireEvent.pointerMove(end, { clientX: 0, clientY: 2, pointerId: 1 });
    fireEvent.pointerUp(end, { clientX: 0, clientY: 0, pointerId: 1 });
    expect(project(onChange.mock.calls[0][0].to)).toEqual({ x: -0, y: 1 });
  });

  it('grows a zero radius along the projected arm', () => {
    const onChange = vi.fn();
    const value: GradientPaint = { kind: 'radial-gradient', center: { x: 0, y: 0 }, radius: 0, stops: STOPS };
    render(<GradientHandles value={value} toScreen={project} toLocal={invert} onChange={onChange} width={400} height={300} />);
    fireEvent.keyDown(screen.getByLabelText('Gradient radius'), { key: 'ArrowRight', shiftKey: true });
    expect(onChange.mock.calls[0][0].radius).toBeGreaterThan(1 / scale);
  });
});

it('projects a radial drag onto its arm, including when crossing the center', () => {
  const onInput = vi.fn();
  const value: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 10, stops: STOPS };
  render(<GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={() => {}} width={400} height={300} />);
  const radius = press('Gradient radius', 1);
  fireEvent.pointerMove(radius, { clientX: 130, clientY: 160, pointerId: 1 });
  fireEvent.pointerMove(radius, { clientX: 112, clientY: 160, pointerId: 1 });
  fireEvent.pointerMove(radius, { clientX: 110, clientY: 160, pointerId: 1 });
  expect(onInput.mock.calls.map(([next]) => next.radius)).toEqual([10, 1, 0.5]);
});

it('keeps the original conic angle on return and takes keyboard steps on the same turn', () => {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const value: GradientPaint = { kind: 'conic-gradient', center: { x: 50, y: 50 }, angle: 1.5 * Math.PI, stops: STOPS };
  render(<GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onInput={onInput} onChange={onChange} width={400} height={300} />);
  const handle = press('Gradient angle', 1);
  const x = Number(handle.getAttribute('cx'));
  const y = Number(handle.getAttribute('cy'));
  fireEvent.pointerMove(handle, { clientX: x + 20, clientY: y, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientX: x, clientY: y, pointerId: 1 });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(onChange.mock.calls[0][0].angle).toBeGreaterThan(value.angle);
  expect(onChange.mock.calls[0][0].angle).toBeLessThan(value.angle + 0.1);
});

it.each([
  { offset: 0, focusStart: false, chosen: 'end' },
  { offset: 0, focusStart: true, chosen: 'start' },
  { offset: 1, focusStart: false, chosen: 'start' },
])('routes a press on overlapping endpoints to the $chosen handle', ({ offset, focusStart, chosen }) => {
  const value = { ...LINEAR, to: { x: offset, y: 0 } };
  const onChange = vi.fn();
  render(<GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
  if (focusStart) screen.getByLabelText('Gradient start').focus();
  const end = screen.getByLabelText('Gradient end');
  fireEvent.pointerDown(end, { clientX: 10, clientY: 20, pointerId: 1 });
  expect(screen.getByLabelText(`Gradient ${chosen}`)).toHaveFocus();
  fireEvent.pointerMove(end, { clientX: 24, clientY: 20, pointerId: 1 });
  fireEvent.pointerUp(end, { clientX: 24, clientY: 20, pointerId: 1 });
  expect(onChange.mock.calls[0][0][chosen === 'start' ? 'from' : 'to'].x).toBe(7 + (chosen === 'end' ? offset : 0));
});

it('routes a press on overlapping endpoints to the focused one inside a shadow root', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const container = shadow.appendChild(document.createElement('div'));
  const value = { ...LINEAR, to: { x: 0, y: 0 } };
  const onChange = vi.fn();
  render(<GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />, { container });
  const start = within(container).getByLabelText('Gradient start');
  const end = within(container).getByLabelText('Gradient end');
  start.focus();
  fireEvent.pointerDown(end, { clientX: 10, clientY: 20, pointerId: 1 });
  fireEvent.pointerMove(end, { clientX: 24, clientY: 20, pointerId: 1 });
  fireEvent.pointerUp(end, { clientX: 24, clientY: 20, pointerId: 1 });
  expect(onChange.mock.calls[0][0].from.x).toBe(7);
  host.remove();
});

it('drags a radial center pressed where its radius handle covers it', () => {
  const onChange = vi.fn();
  // A radius of one overlay pixel at the 2x zoom: the radius handle is drawn over nearly all of the center's.
  const value: GradientPaint = { kind: 'radial-gradient', center: { x: 50, y: 50 }, radius: 0.5, stops: STOPS };
  render(<GradientHandles value={value} toScreen={toScreen} toLocal={toLocal} onChange={onChange} width={400} height={300} />);
  const radius = screen.getByLabelText('Gradient radius');
  fireEvent.pointerDown(radius, { clientX: 110, clientY: 120, pointerId: 1 });
  expect(screen.getByLabelText('Gradient center')).toHaveFocus();
  fireEvent.pointerMove(radius, { clientX: 130, clientY: 140, pointerId: 1 });
  fireEvent.pointerUp(radius, { clientX: 130, clientY: 140, pointerId: 1 });
  expect(onChange.mock.calls[0][0]).toMatchObject({ center: { x: 60, y: 60 }, radius: 0.5 });
});

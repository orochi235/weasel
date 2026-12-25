import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { stubRect } from '../Slider/testing/stubRect';
import { ZoomControl } from './ZoomControl';

const field = () => screen.getByRole('spinbutton', { name: 'Zoom' }) as HTMLInputElement;

describe('ZoomControl', () => {
  it('shows the zoom as a percentage', () => {
    render(<ZoomControl zoom={0.5} onZoomChange={() => {}} />);
    expect(field().value).toBe('50%');
  });

  it('puts the slider on log2 of the zoom, so actual size sits mid-track', () => {
    render(<ZoomControl zoom={1} onZoomChange={() => {}} min={0.25} max={4} />);
    const slider = screen.getByRole('slider', { name: 'Zoom' });
    expect(slider.getAttribute('aria-valuemin')).toBe('-2');
    expect(slider.getAttribute('aria-valuemax')).toBe('2');
    expect(slider.getAttribute('aria-valuenow')).toBe('0');
  });

  it('previews and commits a typed zoom, held inside its range', () => {
    const onZoomInput = vi.fn();
    const onZoomChange = vi.fn();
    render(<ZoomControl zoom={1} onZoomInput={onZoomInput} onZoomChange={onZoomChange} max={2} />);
    fireEvent.change(field(), { target: { value: '150%' } });
    fireEvent.blur(field());
    expect(onZoomInput).toHaveBeenCalledExactlyOnceWith(1.5);
    expect(onZoomChange).toHaveBeenCalledExactlyOnceWith(1.5);
  });

  it('takes a typed zoom to a caller that passes only onZoomInput', () => {
    const onZoomInput = vi.fn();
    render(<ZoomControl zoom={1} onZoomInput={onZoomInput} />);
    fireEvent.change(field(), { target: { value: '150%' } });
    fireEvent.blur(field());
    expect(onZoomInput).toHaveBeenCalledWith(1.5);
  });

  it('commits through onZoomChange when there is no onZoomInput', () => {
    const onZoomChange = vi.fn();
    render(<ZoomControl zoom={1} onZoomChange={onZoomChange} />);
    fireEvent.change(field(), { target: { value: '25%' } });
    fireEvent.blur(field());
    expect(onZoomChange).toHaveBeenCalledWith(0.25);
  });

  it('accepts an extra class name', () => {
    const { container } = render(<ZoomControl zoom={1} onZoomChange={() => {}} className="is-mine" />);
    expect((container.firstChild as HTMLElement).className).toContain('is-mine');
  });

  it('steps on from past the outermost octave to the end of the range, never back', () => {
    const onZoomChange = vi.fn();
    const { rerender } = render(<ZoomControl zoom={6} onZoomChange={onZoomChange} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Zoom' }), { key: 'ArrowRight' });
    expect(onZoomChange).toHaveBeenLastCalledWith(8);
    rerender(<ZoomControl zoom={0.15} onZoomChange={onZoomChange} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Zoom' }), { key: 'ArrowLeft' });
    expect(onZoomChange.mock.calls.at(-1)?.[0]).toBeCloseTo(0.1, 6);
  });

  it('speaks the zoom as the percentage the field shows', () => {
    render(<ZoomControl zoom={0.5} onZoomChange={() => {}} />);
    expect(screen.getByRole('slider', { name: 'Zoom' }).getAttribute('aria-valuetext')).toBe('50%');
  });

  it('shows a zoom past a narrowed range at its end in the field as on the slider', () => {
    render(<ZoomControl zoom={4} onZoomChange={() => {}} max={2} />);
    expect(field().value).toBe('200%');
    expect(screen.getByRole('slider', { name: 'Zoom' }).getAttribute('aria-valuetext')).toBe('200%');
  });

  it('takes edits with onZoomInput alone', () => {
    const onZoomInput = vi.fn();
    render(<ZoomControl zoom={1} onZoomInput={onZoomInput} />);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Zoom' }), { key: 'ArrowRight' });
    expect(onZoomInput).toHaveBeenLastCalledWith(2);
    fireEvent.change(field(), { target: { value: '150%' } });
    expect(() => fireEvent.blur(field())).not.toThrow();
  });

  it('tells the caller a slider drag was canceled', () => {
    const onZoomInput = vi.fn();
    const onZoomChange = vi.fn();
    const onZoomCancel = vi.fn();
    render(<ZoomControl zoom={1} onZoomInput={onZoomInput} onZoomChange={onZoomChange} onZoomCancel={onZoomCancel} min={0.25} max={4} />);
    const thumb = screen.getByRole('slider', { name: 'Zoom' });
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 150, clientY: 4, pointerId: 1 });
    fireEvent.keyDown(thumb, { key: 'Escape' });
    expect(onZoomInput).toHaveBeenLastCalledWith(1);
    expect(onZoomCancel).toHaveBeenCalledTimes(1);
    expect(onZoomChange).not.toHaveBeenCalled();
  });
});

it('commits actual size with a fractional minimum', () => {
  const onZoomChange = vi.fn();
  render(<ZoomControl zoom={0.5} min={0.125} onZoomChange={onZoomChange} />);
  fireEvent.change(field(), { target: { value: '100%' } });
  fireEvent.blur(field());
  expect(onZoomChange).toHaveBeenCalledExactlyOnceWith(1);
});

it.each(['escape', 'return'])('restores the exact zoom outside the displayed range on %s', (end) => {
  const input = vi.fn();
  const change = vi.fn();
  const cancel = vi.fn();
  function Controlled() {
    const [zoom, setZoom] = useState(4);
    return <ZoomControl zoom={zoom} min={0.5} max={2} onZoomChange={change} onZoomCancel={cancel}
      onZoomInput={(next) => { input(next); setZoom(next); }} />;
  }
  render(<Controlled />);
  const thumb = screen.getByRole('slider', { name: 'Zoom' });
  stubRect(thumb.parentElement!, { left: 0, width: 200 });
  fireEvent.pointerDown(thumb, { clientX: 200, clientY: 4, pointerId: 1, button: 0 });
  fireEvent.pointerMove(document, { clientX: 100, clientY: 4, pointerId: 1 });
  expect(input).toHaveBeenLastCalledWith(1);
  if (end === 'escape') {
    fireEvent.keyDown(thumb, { key: 'Escape' });
  } else {
    fireEvent.pointerMove(document, { clientX: 200, clientY: 4, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 200, clientY: 4, pointerId: 1 });
  }
  expect(input).toHaveBeenLastCalledWith(4);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(change).not.toHaveBeenCalled();
});

describe('a zoom range narrowed mid-drag', () => {
  function Narrowing({ max, input, change }: { max: number; input: (z: number) => void; change: (z: number) => void }) {
    const [zoom, setZoom] = useState(1);
    return <ZoomControl zoom={zoom} min={0.125} max={max} onZoomChange={change}
      onZoomInput={(next) => { input(next); setZoom(next); }} />;
  }

  it('commits the new end for a release that does not move', () => {
    const input = vi.fn();
    const change = vi.fn();
    const { rerender } = render(<Narrowing max={8} input={input} change={change} />);
    const thumb = screen.getByRole('slider', { name: 'Zoom' });
    stubRect(thumb.parentElement!, { left: 0, width: 200 });
    fireEvent.pointerDown(thumb, { clientX: 100, clientY: 4, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 190, clientY: 4, pointerId: 1 });
    expect(input.mock.calls.at(-1)?.[0]).toBeGreaterThan(4);
    rerender(<Narrowing max={4} input={input} change={change} />);
    fireEvent.pointerUp(document, { clientX: 190, clientY: 4, pointerId: 1 });
    expect(change).toHaveBeenLastCalledWith(4);
    expect(input).toHaveBeenLastCalledWith(4);
  });
});

it('commits the new end for a drag begun past it and released there', () => {
  const input = vi.fn();
  const change = vi.fn();
  function Started({ max }: { max: number }) {
    const [zoom, setZoom] = useState(6);
    return <ZoomControl zoom={zoom} min={0.125} max={max} onZoomChange={change}
      onZoomInput={(next) => { input(next); setZoom(next); }} />;
  }
  const { rerender } = render(<Started max={8} />);
  const thumb = screen.getByRole('slider', { name: 'Zoom' });
  stubRect(thumb.parentElement!, { left: 0, width: 200 });
  const at = 100 + (Math.log2(6) * 200) / 6;
  fireEvent.pointerDown(thumb, { clientX: at, clientY: 4, pointerId: 1, button: 0 });
  fireEvent.pointerMove(document, { clientX: 150, clientY: 4, pointerId: 1 });
  rerender(<Started max={4} />);
  fireEvent.pointerMove(document, { clientX: 200, clientY: 4, pointerId: 1 });
  fireEvent.pointerUp(document, { clientX: 200, clientY: 4, pointerId: 1 });
  expect(change).toHaveBeenLastCalledWith(4);
});

it.each(['escape', 'unreadable', 'untouched'])('handles a typed zoom ending with %s', (end) => {
  const cancel = vi.fn();
  const input = vi.fn();
  const change = vi.fn();
  render(<ZoomControl zoom={1} onZoomCancel={cancel} onZoomInput={input} onZoomChange={change} />);
  const editor = field();
  act(() => editor.focus());
  if (end !== 'untouched') fireEvent.change(editor, { target: { value: '150%' } });
  if (end === 'escape') {
    fireEvent.keyDown(editor, { key: 'Escape' });
  } else {
    if (end === 'unreadable') fireEvent.change(editor, { target: { value: 'unreadable' } });
    fireEvent.blur(editor);
  }
  expect(cancel).toHaveBeenCalledTimes(end === 'untouched' ? 0 : 1);
  expect(input).not.toHaveBeenCalled();
  expect(change).not.toHaveBeenCalled();
});

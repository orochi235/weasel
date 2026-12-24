import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Stroke, Fill } from '@weasel-js/core';
import { PATH_Z } from '@weasel-js/geom';
import { StrokeAndFillDemo } from '../StrokeAndFillDemo';
import { renderWithIcons } from '../../testIcons';

// jsdom's canvas rect is all zeros and the view is identity, so client coords
// are world coords.
function click(canvas: HTMLCanvasElement, x: number, y: number) {
  act(() => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
  });
}

function drag(canvas: HTMLCanvasElement, points: readonly (readonly [number, number])[]) {
  act(() => {
    const fire = (type: string, [x, y]: readonly [number, number]) =>
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
    fire('pointerdown', points[0]!);
    for (const p of points.slice(1)) fire('pointermove', p);
    fire('pointerup', points.at(-1)!);
  });
}

function data(id: string): { fill?: Fill; stroke?: Stroke; vertexColors?: number[] } {
  return window.__weaselTest!.getScene().nodes.find((n) => n.id === id)!.data as never;
}

beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  // `SceneGradientHandles` measures its container; jsdom ships no
  // ResizeObserver, and `useNodeOverlayFrame`'s own tests stub it the same way.
  if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
    class StubRO {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    (globalThis as unknown as { ResizeObserver: typeof StubRO }).ResizeObserver = StubRO;
  }
});

// The test hook installs once and stays bound to the first canvas's scene.
afterEach(() => {
  delete window.__weaselTest;
});

describe('StrokeAndFillDemo', () => {
  it('commits a pencil stroke as an open path, with no edge back to its start', () => {
    const canvas = renderWithIcons(<StrokeAndFillDemo />).container.querySelector('canvas')!;
    const existing = new Set(window.__weaselTest!.getScene().nodes.map((n) => n.id));
    fireEvent.click(screen.getByRole('button', { name: /pencil/i }));
    drag(canvas, [[60, 260], [90, 200], [150, 190], [180, 250]]);
    const stroke = window.__weaselTest!.getScene().nodes.find((n) => !existing.has(n.id));
    const path = (stroke!.data as { path: { kind: string; commands: Uint8Array } }).path;
    expect(path.kind).toBe('polygon');
    expect(path.commands.at(-1)).not.toBe(PATH_Z);
  });

  it('opens on the rect with both paint slots in the panel', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    expect(container.querySelector('canvas')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fill' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stroke' })).toBeTruthy();
    expect(screen.getByLabelText('Width')).toBeTruthy();
  });

  it('swaps the panel for the vertex swatches when the heptagon is selected', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;

    click(canvas, 430, 125);
    expect(screen.queryByRole('button', { name: 'Fill' })).toBeNull();
    expect(screen.getAllByLabelText(/^Vertex \d$/)).toHaveLength(7);
  });

  it('recolors one vertex and leaves the other six alone', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;
    const before = data('petal').vertexColors!;

    click(canvas, 430, 125);
    // `ColorField` commits on blur: a native color input fires `change` per
    // tick, and committing each one would be an undo entry per tick.
    act(() => {
      const swatch = screen.getByLabelText('Vertex 1');
      fireEvent.input(swatch, { target: { value: '#000000' } });
      fireEvent.blur(swatch);
    });

    const after = data('petal').vertexColors!;
    expect(after.slice(0, 4)).toEqual([0, 0, 0, 1]);
    expect(after.slice(4)).toEqual(before.slice(4));
  });

  it("recolors a stop of the rect's gradient fill from its swatch chip, keeping the gradient", () => {
    renderWithIcons(<StrokeAndFillDemo />);
    fireEvent.click(screen.getByRole('button', { name: 'Fill' }));
    act(() => {
      const stop = screen.getByLabelText('Stop 1');
      fireEvent.input(stop, { target: { value: '#000000' } });
      fireEvent.blur(stop);
    });
    const paint = data('swatch').fill!.paint as { kind: string; stops: { color: string }[] };
    expect(paint.kind).toBe('linear-gradient');
    expect(paint.stops[0].color).toBe('#000000ff');
    expect(paint.stops).toHaveLength(3);
  });

  it('sets the stroke width from the panel slider', () => {
    renderWithIcons(<StrokeAndFillDemo />);
    act(() => {
      fireEvent.change(screen.getByLabelText('Width'), { target: { value: '7' } });
    });
    expect(data('swatch').stroke!.width).toBe(7);
  });

  it('follows a width drag on the slider, and writes the stroke once, at the release', () => {
    renderWithIcons(<StrokeAndFillDemo />);
    const width = screen.getByLabelText<HTMLInputElement>('Width');
    act(() => { fireEvent.pointerDown(width); });
    act(() => { fireEvent.input(width, { target: { value: '9' } }); });
    act(() => { fireEvent.input(width, { target: { value: '12' } }); });
    expect(width.value).toBe('12');
    expect(data('swatch').stroke!.width).toBe(6);
    act(() => { fireEvent.change(width, { target: { value: '12' } }); });
    act(() => { fireEvent.pointerUp(width); });
    expect(data('swatch').stroke!.width).toBe(12);
  });

  it('puts the slider back and writes nothing when Escape cancels a width drag', () => {
    renderWithIcons(<StrokeAndFillDemo />);
    const width = screen.getByLabelText<HTMLInputElement>('Width');
    act(() => { fireEvent.pointerDown(width); });
    act(() => { fireEvent.input(width, { target: { value: '15' } }); });
    act(() => { fireEvent.keyDown(width, { key: 'Escape' }); });
    act(() => { fireEvent.pointerUp(width); });
    expect(width.value).toBe('6');
    expect(data('swatch').stroke!.width).toBe(6);
  });

  it('drives the polyline taper from the panel slider', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;

    click(canvas, 300, 380);
    act(() => {
      fireEvent.change(screen.getByLabelText('Taper'), { target: { value: '32' } });
    });

    expect(data('ribbon').stroke!.vertexWidths).toEqual([4, 32, 32, 32, 4]);
  });

  it('tapers the ribbon alone while another shape is selected beside it', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;
    const swatch = data('swatch').stroke;
    click(canvas, 300, 380);
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 150, clientY: 120, pointerId: 1, shiftKey: true }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 150, clientY: 120, pointerId: 1, shiftKey: true }));
    });
    act(() => {
      fireEvent.change(screen.getByLabelText('Taper'), { target: { value: '32' } });
    });
    expect(data('ribbon').stroke!.vertexWidths).toEqual([4, 32, 32, 32, 4]);
    expect(data('swatch').stroke).toEqual(swatch);
  });

  it('tapers every inner anchor of the ribbon after an anchor is inserted', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;
    const press = (type: string, init: PointerEventInit = {}) =>
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 365, clientY: 335, pointerId: 1, ...init }));
    act(() => {
      for (let i = 0; i < 2; i++) { press('pointerdown'); press('pointerup'); }
    });
    act(() => { press('pointerdown', { altKey: true }); press('pointerup', { altKey: true }); });
    expect(data('ribbon').stroke!.vertexWidths).toHaveLength(6);
    act(() => {
      fireEvent.change(screen.getByLabelText('Taper'), { target: { value: '32' } });
    });
    expect(data('ribbon').stroke!.vertexWidths).toEqual([4, 32, 32, 32, 32, 4]);
  });

  it('offers Width only for a stroke whose anchors follow it', () => {
    const { container } = renderWithIcons(<StrokeAndFillDemo />);
    const canvas = container.querySelector('canvas')!;
    expect(screen.queryByLabelText('Width')).not.toBeNull();
    click(canvas, 300, 380);
    expect(screen.queryByLabelText('Width')).toBeNull();
    expect(screen.queryByLabelText('Taper')).not.toBeNull();
  });
});

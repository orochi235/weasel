import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { CurveEditor, type ControlPoint } from './CurveEditor';
import { handleSize } from '../../handles';

describe('CurveEditor — rendering', () => {
  it('names the plot from aria-label', () => {
    const { getByRole } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} onInput={() => {}} width={200} height={100} aria-label="Falloff" />,
    );
    expect(getByRole('group', { name: 'Falloff' })).toBeTruthy();
  });

  it('renders an SVG with the configured width and height', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('width')).toBe('200');
    expect(svg!.getAttribute('height')).toBe('100');
  });

  it('renders one circle per control point', () => {
    const value: ControlPoint[] = [
      { x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 },
    ];
    const { container } = render(
      <CurveEditor value={value} onInput={() => {}} width={200} height={100} />,
    );
    const circles = container.querySelectorAll('[data-anchor-index]');
    expect(circles.length).toBe(3);
  });

  it('renders a path element for the curve when there are >= 2 anchors', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    const path = container.querySelector('path');
    expect(path).not.toBeNull();
    expect(path!.getAttribute('d')).toMatch(/^M/);
  });

  it('renders no path when fewer than 2 anchors', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0.5, y: 0.5 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    expect(container.querySelector('path')).toBeNull();
    expect(container.querySelectorAll('[data-anchor-index]').length).toBe(1);
  });
});

describe('CurveEditor — drag', () => {
  it('fires onInput when an anchor is dragged', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={onInput}
        width={200}
        height={100}
      />,
    );
    const circles = container.querySelectorAll('[data-anchor-index]');
    const middle = circles[1] as Element;

    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1 });

    expect(onInput).toHaveBeenCalled();
    const lastCall = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(lastCall).toHaveLength(3);
    expect(lastCall[1].x).not.toBe(0.5);
  });

  it('fires onChange once with (next, prev) on pointerup', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const initial = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];
    const { container } = render(
      <CurveEditor
        value={initial}
        onInput={onInput}
        onChange={onChange}
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;

    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 120, clientY: 30, pointerId: 1 });

    expect(onChange).toHaveBeenCalledTimes(1);
    const [next, prev] = onChange.mock.calls[0];
    expect(prev).toEqual(initial);
    expect(next[1].x).not.toBe(0.5);
  });

  it('clamps x between neighbors in 1D mode', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.4, y: 0.4 }, { x: 0.8, y: 0.8 }]}
        onInput={onInput}
        domain="1d"
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 80, clientY: 60, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 500, clientY: 50, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][1].x).toBe(0.8);

    fireEvent.pointerMove(document, { clientX: -500, clientY: 50, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][1].x).toBe(0);
  });

  it('does NOT clamp x to neighbors in 2D mode (still clamps to canvas)', () => {
    const onInput = vi.fn();
    // Use a configuration where the right neighbor is at 0.8 — well
    // inside the [0, 1] canvas range — so we can distinguish
    // neighbor-clamping (1D) from canvas-clamping (always).
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.4, y: 0.4 }, { x: 0.8, y: 0.8 }]}
        onInput={onInput}
        domain="2d"
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 80, clientY: 60, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 500, clientY: 50, pointerId: 1 });

    const last = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    // In 2D, the middle anchor can exceed the right neighbor's x (0.8)…
    expect(last[1].x).toBeGreaterThan(0.8);
    // …but is still clamped to the canvas's xMax (1.0).
    expect(last[1].x).toBeLessThanOrEqual(1.0);
  });

  // Regression: when modelRange has yMin > yMax (e.g. yRange=[100,0] for
  // SVG-style coords), the final clamp `Math.max(yMin, Math.min(yMax, ny))`
  // collapses every drag to the same value. Same for inverted xRange.
  it('clamps dragged anchors to the visible plot with inverted yRange', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 50 }, { x: 1, y: 50 }]}
        onInput={onInput}
        xRange={[0, 1]}
        yRange={[100, 0]}
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    // Move the pointer to the middle of the plot vertically. In an
    // inverted yRange, plotY=30 corresponds to modelY=30 (not 100).
    fireEvent.pointerDown(first, { clientX: 0, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 0, clientY: 30, pointerId: 1 });

    const last = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(last[0].y).toBeGreaterThanOrEqual(0);
    expect(last[0].y).toBeLessThanOrEqual(100);
    // The pre-fix bug snapped y to 100 (yMax under the old non-normalised
    // clamp). Verify the new value reflects the pointer position.
    expect(last[0].y).toBeLessThan(100);
    expect(last[0].y).toBeGreaterThan(0);
  });

  it('clamps dragged anchors to the visible plot with inverted xRange', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0.5, y: 0 }, { x: 0.5, y: 1 }]}
        onInput={onInput}
        xRange={[1, 0]}
        yRange={[0, 1]}
        width={200}
        height={100}
        domain="2d"
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 100, pointerId: 1 });

    const last = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(last[0].x).toBeGreaterThanOrEqual(0);
    expect(last[0].x).toBeLessThanOrEqual(1);
    // The pre-fix bug snapped x to 1 (xMin under the old non-normalised
    // clamp, since min > max collapses).
    expect(last[0].x).toBeLessThan(1);
    expect(last[0].x).toBeGreaterThan(0);
  });

  it('drags past the plot clamp to the correct edge under inverted yRange', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 50 }, { x: 1, y: 50 }]}
        onInput={onInput}
        xRange={[0, 1]}
        yRange={[100, 0]}
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, { clientX: 0, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 0, clientY: -500, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][0].y).toBe(0);

    fireEvent.pointerMove(document, { clientX: 0, clientY: 600, pointerId: 1 });
    expect(onInput.mock.calls.at(-1)![0][0].y).toBe(100);
  });
});

describe('CurveEditor — add and delete', () => {
  it('adds an anchor on empty-plot click when addPointMode="click-empty"', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={onInput}
        onChange={onChange}
        addPointMode="click-empty"
        width={200}
        height={100}
      />,
    );
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 50, pointerId: 2 });

    expect(onChange).toHaveBeenCalledTimes(1);
    const [next] = onChange.mock.calls[0];
    expect(next).toHaveLength(3);
  });

  it('adds an anchor on curve click when addPointMode="click-curve"', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={onInput}
        onChange={onChange}
        addPointMode="click-curve"
        width={200}
        height={100}
      />,
    );
    // Click near the middle of the curve (which is on the y=x line for a
    // two-anchor [(0,0),(1,1)] curve, so model (0.5, 0.5) is plot (100, 50)).
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 50, pointerId: 3 });
    // After pointerDown alone, onInput has fired (insertion + drag-in-progress)
    // but commit waits for pointerUp.
    expect(onInput).toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, { clientX: 100, clientY: 50, pointerId: 3 });
    expect(onChange).toHaveBeenCalledTimes(1);
    const [next] = onChange.mock.calls[0];
    expect(next).toHaveLength(3);
  });

  it('adds on a curve press beside a hidden pinned endpoint, which takes no press', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        addPointMode="click-curve"
        endpoints="pinned-both"
        hideNonInteractive
        width={200}
        height={100}
      />,
    );
    // Model (0.05, 0.05) on the curve, 11px from the hidden endpoint at plot (0, 100).
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 10, clientY: 95, pointerId: 3 });
    fireEvent.pointerUp(document, { clientX: 10, clientY: 95, pointerId: 3 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toHaveLength(3);
  });

  it('does not add on click when addPointMode="never"', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        addPointMode="never"
        width={200}
        height={100}
      />,
    );
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 50, pointerId: 4 });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('inserts at x-sorted index in 1D mode (click-empty)', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        domain="1d"
        addPointMode="click-empty"
        width={200}
        height={100}
      />,
    );
    // Click at plot (50, 50) → model (0.25, 0.5). Should insert at index 1.
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 50, clientY: 50, pointerId: 5 });

    const [next] = onChange.mock.calls[0];
    expect(next[1].x).toBeCloseTo(0.25, 2);
    expect(next).toHaveLength(3);
  });

  it('inserts at x-sorted index under constrain="function" (click-empty)', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        constrain="function"
        addPointMode="click-empty"
        width={200}
        height={100}
      />,
    );
    fireEvent.pointerDown(container.querySelector('svg')!, { clientX: 50, clientY: 50, pointerId: 5 });
    const [next] = onChange.mock.calls[0];
    expect(next.map((p: ControlPoint) => p.x)).toEqual([0, 0.25, 1]);
  });

  it('adds nothing outside pinned endpoints in 1D mode (click-empty)', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0.2, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        domain="1d"
        endpoints="pinned-both"
        addPointMode="click-empty"
        width={200}
        height={100}
      />,
    );
    fireEvent.pointerDown(container.querySelector('svg')!, { clientX: 10, clientY: 50, pointerId: 5 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('inserts ahead of a pinned last endpoint in 2D mode (click-empty)', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        endpoints="pinned-both"
        addPointMode="click-empty"
        width={200}
        height={100}
      />,
    );
    fireEvent.pointerDown(container.querySelector('svg')!, { clientX: 50, clientY: 50, pointerId: 5 });
    const [next] = onChange.mock.calls[0];
    expect(next.map((p: ControlPoint) => p.x)).toEqual([0, 0.25, 1]);
  });

  it('refuses to delete when at minPoints floor', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        minPoints={3}
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 50, shiftKey: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('refuses to add when at maxPoints ceiling', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        addPointMode="click-empty"
        maxPoints={2}
        width={200}
        height={100}
      />,
    );
    const svg = container.querySelector('svg')!;
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 50, pointerId: 51 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('deletes an anchor on shift+click', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, {
      clientX: 100, clientY: 50, pointerId: 6, shiftKey: true,
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    const [next] = onChange.mock.calls[0];
    expect(next).toHaveLength(2);
    expect(next).toEqual([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  });
});

describe('CurveEditor — endpoint constraints', () => {
  it('pinned-x: first anchor x locked to xRange[0]', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={onInput}
        endpoints="pinned-x"
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, { clientX: 0, clientY: 100, pointerId: 7 });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 30, pointerId: 7 });

    const last = onInput.mock.calls[onInput.mock.calls.length - 1][0];
    expect(last[0].x).toBe(0);   // x clamped to xRange[0]
    expect(last[0].y).not.toBe(0); // y is editable
  });

  it('pinned-both: an endpoint away from the corner holds its own position', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0.3 }, { x: 1, y: 0.8 }]}
        onInput={onInput}
        endpoints="pinned-both"
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, { clientX: 0, clientY: 70, pointerId: 9 });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 30, pointerId: 9 });

    expect(onInput).not.toHaveBeenCalled();
  });

  it('pinned-both: first anchor stays at the corner', () => {
    const onInput = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={onInput}
        endpoints="pinned-both"
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, { clientX: 0, clientY: 100, pointerId: 8 });
    fireEvent.pointerMove(document, { clientX: 60, clientY: 30, pointerId: 8 });

    expect(onInput).not.toHaveBeenCalled();
  });

  it('pinned endpoints cannot be deleted via shift+click', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        endpoints="pinned-x"
        width={200}
        height={100}
      />,
    );
    const first = container.querySelectorAll('[data-anchor-index]')[0] as Element;
    fireEvent.pointerDown(first, {
      clientX: 0, clientY: 100, pointerId: 9, shiftKey: true,
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  // The drawn size is an SVG geometry attribute, so it is readable here; the
  // token it comes from is not, because jsdom resolves no var(). Asserting the
  // attribute against `handleSize` stands in for the visual claim that an
  // endpoint and a locked point are the two off-default handle ranks.
  it('draws endpoint and locked diamonds at the handle ranks the theme sets', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5, locked: true }, { x: 1, y: 1 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    const marks = container.querySelectorAll('rect[data-anchor-index]');
    expect(marks.length).toBe(3);
    const edge = (el: Element) => Number(el.getAttribute('width'));
    expect(edge(marks[0])).toBe(handleSize('--wzl-handle-size-lg'));
    expect(edge(marks[2])).toBe(handleSize('--wzl-handle-size-lg'));
    expect(edge(marks[1])).toBe(handleSize('--wzl-handle-size-sm'));
    for (const m of marks) {
      expect(m.getAttribute('height')).toBe(m.getAttribute('width'));
      // Centered on its point: the rotate() origin is the point itself.
      const [, cx, cy] = /rotate\(45 ([\d.]+) ([\d.]+)\)/.exec(m.getAttribute('transform')!)!;
      expect(Number(m.getAttribute('x'))).toBeCloseTo(Number(cx) - edge(m) / 2);
      expect(Number(m.getAttribute('y'))).toBeCloseTo(Number(cy) - edge(m) / 2);
    }
  });

  it('renders pinned endpoints with the pinned visual class', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        endpoints="pinned-both"
        width={200}
        height={100}
      />,
    );
    const circles = container.querySelectorAll('[data-anchor-index]');
    expect(circles[0].getAttribute('class')).toMatch(/pinned/);
    expect(circles[2].getAttribute('class')).toMatch(/pinned/);
    expect(circles[1].getAttribute('class')).not.toMatch(/pinned/);
  });
});

describe('CurveEditor — visual chrome', () => {
  it('renders grid lines when grid is an object', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        grid={{}}
        width={200}
        height={100}
      />,
    );
    const gridLines = container.querySelectorAll('[data-plot-element="grid"]');
    expect(gridLines.length).toBeGreaterThan(0);
  });

  it('omits grid lines when grid is omitted, false, or null', () => {
    for (const grid of [undefined, false as const, null]) {
      const { container } = render(
        <CurveEditor
          value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
          onInput={() => {}}
          grid={grid}
          width={200}
          height={100}
        />,
      );
      expect(container.querySelectorAll('[data-plot-element="grid"]').length).toBe(0);
    }
  });

  it('honors grid.divisions count', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        grid={{ divisions: 5 }}
        width={200}
        height={100}
      />,
    );
    // 5 divisions × 2 axes = 10 internal grid lines.
    const gridLines = container.querySelectorAll('[data-plot-element="grid"]');
    expect(gridLines.length).toBe(10);
  });

  it('renders axis lines by default', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    const axes = container.querySelectorAll('[data-plot-element="axis"]');
    expect(axes.length).toBe(2);
  });

  it('omits axis lines when axes is false or null', () => {
    for (const axes of [false as const, null]) {
      const { container } = render(
        <CurveEditor
          value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
          onInput={() => {}}
          axes={axes}
          width={200}
          height={100}
        />,
      );
      expect(container.querySelectorAll('[data-plot-element="axis"]').length).toBe(0);
    }
  });

  it('renders a fill path in 1D mode when fill is configured', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        domain="1d"
        fill={{ side: 'below' }}
        width={200}
        height={100}
      />,
    );
    const fillEl = container.querySelector('[data-curve-element="fill"]');
    expect(fillEl).not.toBeNull();
    const d = fillEl!.getAttribute('d')!;
    expect(d).toMatch(/^M/);
    expect(d).toMatch(/Z$/);
  });

  it('writes the fill color it is given, a color source, onto the fill path', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        fill={{ side: 'below', color: { ref: 'accent' } }}
        width={200}
        height={100}
      />,
    );
    const fillEl = container.querySelector<SVGPathElement>('[data-curve-element="fill"]')!;
    expect(fillEl.style.getPropertyValue('--curve-fill')).toBe('var(--wzl-accent)');
  });

  it('renders fill in 2D mode as well (closes along the chosen edge)', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        domain="2d"
        fill={{ side: 'below' }}
        width={200}
        height={100}
      />,
    );
    const fillEl = container.querySelector('[data-curve-element="fill"]');
    expect(fillEl).not.toBeNull();
  });

  it('omits fill when fill is false, null, or omitted', () => {
    for (const fill of [undefined, false as const, null]) {
      const { container } = render(
        <CurveEditor
          value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
          onInput={() => {}}
          domain="1d"
          fill={fill}
          width={200}
          height={100}
        />,
      );
      expect(container.querySelector('[data-curve-element="fill"]')).toBeNull();
    }
  });

  it('marks the dragged anchor with the active class', () => {
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        width={200}
        height={100}
      />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1];
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 10 });
    expect(middle.getAttribute('class')).toMatch(/active/);
    fireEvent.pointerUp(document, { clientX: 100, clientY: 50, pointerId: 10 });
    expect(middle.getAttribute('class')).not.toMatch(/active/);
  });
});

describe('CurveEditor — pointer session', () => {
  function dragging() {
    const onChange = vi.fn();
    const onInput = vi.fn();
    const initial = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];
    const { container } = render(
      <CurveEditor value={initial} onInput={onInput} onChange={onChange} width={200} height={100} />,
    );
    const svg = container.querySelector('svg')!;
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
    return { svg, onInput, onChange };
  }

  it('commits a release that lands outside the plot', () => {
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    const { onChange } = dragging();
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(outside, { clientX: 900, clientY: 900, pointerId: 1, bubbles: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    outside.remove();
  });

  // Chrome releases capture a beat before it delivers pointerup, so ending the
  // gesture here throws away a release that has already been dispatched. The
  // other half of the rule — a detached origin does cancel — is owned by
  // pointerSession.test.ts.
  it('keeps dragging when capture is lost and the plot is still in the document', () => {
    const { svg, onInput } = dragging();
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
    const moves = onInput.mock.calls.length;
    fireEvent(svg, new PointerEvent('lostpointercapture', { pointerId: 1, bubbles: true }));
    fireEvent.pointerMove(document, { clientX: 160, clientY: 10, pointerId: 1, buttons: 1 });
    expect(onInput.mock.calls.length).toBeGreaterThan(moves);
  });

  it('treats a move with no button held as the release it missed', () => {
    const { onInput, onChange } = dragging();
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 160, clientY: 10, pointerId: 1, buttons: 0 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][1]).toEqual({ x: 0.8, y: 0.9 });
    expect(onInput.mock.calls.at(-1)![0]).toEqual(onChange.mock.calls[0][0]);
    const inputs = onInput.mock.calls.length;
    fireEvent.pointerMove(document, { clientX: 180, clientY: 10, pointerId: 1, buttons: 0 });
    expect(onInput.mock.calls.length).toBe(inputs);
  });

  it('drags through the committed callbacks, not an abandoned render\'s', () => {
    const committed = { onInput: vi.fn() };
    const abandoned = { onInput: vi.fn() };
    const value = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];
    renderThenAbandon(committed, abandoned, (cbs) => (
      <CurveEditor value={value} width={200} height={100} {...cbs} />
    ));
    const middle = document.querySelectorAll('[data-anchor-index]')[1] as Element;
    // Inside act, the suspended transition holds back every render the drag
    // asks for, so each event reads what the abandoned render left — or not.
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
    expect(abandoned.onInput).not.toHaveBeenCalled();
    expect(committed.onInput).toHaveBeenCalled();
  });

  it('unmounting mid-gesture stops the drag reaching the document', () => {
    const onInput = vi.fn();
    const { container, unmount } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]} onInput={onInput} width={200} height={100} />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
    unmount();
    onInput.mockClear();
    fireEvent.pointerMove(document, { clientX: 160, clientY: 10, pointerId: 1, buttons: 1 });
    expect(onInput).not.toHaveBeenCalled();
  });
});

// PROXY ASSERTION — see Ruler.test.tsx for why this is asserted rather than the
// browser behaviour it stands in for. Consumers render their own SVG chrome
// into the plot through `children`, and capture would kill the click on it.
describe('CurveEditor — pointer capture', () => {
  it('never captures the pointer', () => {
    const capture = vi.fn();
    Element.prototype.setPointerCapture = capture;
    const { container } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]} onInput={() => {}} width={200} height={100} />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    fireEvent.pointerDown(middle, { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: 120, clientY: 30, pointerId: 1 });
    expect(capture).not.toHaveBeenCalled();
  });
});

describe('CurveEditor — keyboard and accessibility', () => {
  it('makes each movable anchor focusable and names it', () => {
    const { container } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.25 }, { x: 1, y: 1 }]} onInput={() => {}} width={200} height={100} />,
    );
    const middle = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    expect(middle.getAttribute('tabindex')).toBe('0');
    expect(middle.getAttribute('role')).toBe('button');
    expect(middle.getAttribute('aria-label')).toMatch(/point 2/i);
  });

  it('leaves a locked anchor out of the tab order', () => {
    const { container } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5, locked: true }, { x: 1, y: 1 }]} onInput={() => {}} width={200} height={100} />,
    );
    const locked = container.querySelectorAll('[data-anchor-index]')[1] as Element;
    expect(locked.getAttribute('tabindex')).toBeNull();
  });

  it('nudges a focused anchor with the arrow keys and commits once per press', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]} onInput={() => {}} onChange={onChange} width={200} height={100} />,
    );
    fireEvent.keyDown(container.querySelectorAll('[data-anchor-index]')[1], { key: 'ArrowUp' });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][1].y).toBeCloseTo(0.51);
    fireEvent.keyDown(container.querySelectorAll('[data-anchor-index]')[1], { key: 'ArrowLeft', shiftKey: true });
    expect(onChange.mock.calls[1][0][1].x).toBeCloseTo(0.4);
  });

  it.each([
    { start: 0.5, step: 0.1, key: 'ArrowUp', shift: false, end: 0.6 },
    { start: 0.5, step: 0.001, key: 'ArrowUp', shift: false, end: 0.501 },
    { start: 0.5, step: 0.001, key: 'ArrowUp', shift: true, end: 0.51 },
    { start: 0.55, step: 0.1, key: 'ArrowDown', shift: false, end: 0.5 },
    { start: 1, step: 0.3, key: 'ArrowDown', shift: false, end: 0.9 },
    { start: 0.9, step: 0.3, key: 'ArrowUp', shift: false, end: 1 },
    { start: 0.1, step: 0.1, key: 'ArrowDown', shift: true, end: 0 },
  ])('nudges height $start toward $end on its configured grid', ({ start, step, key, shift, end }) => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: start }, { x: 1, y: 1 }]}
        onChange={onChange} yRange={[0, 1]} yKeyStep={step} width={200} height={100} />,
    );
    fireEvent.keyDown(container.querySelectorAll('[data-anchor-index]')[1], { key, shiftKey: shift });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][1].y).toBe(end);
  });

  it('holds a keyboard nudge to the same constraints as a drag', () => {
    const onChange = vi.fn();
    const { container } = render(
      <CurveEditor
        value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]}
        onInput={() => {}}
        onChange={onChange}
        endpoints="pinned-both"
        width={200}
        height={100}
      />,
    );
    fireEvent.keyDown(container.querySelectorAll('[data-anchor-index]')[0], { key: 'ArrowUp' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('undoes a keyboard nudge', () => {
    const onInput = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<ControlPoint[]>([{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]);
      return <CurveEditor value={value} onInput={(next) => { onInput(next); setValue(next); }} width={200} height={100} />;
    }
    const { container } = render(<Controlled />);
    fireEvent.keyDown(container.querySelectorAll('[data-anchor-index]')[1], { key: 'ArrowUp' });
    fireEvent.keyDown(container.querySelector('svg')!, { key: 'z', ctrlKey: true });
    expect(onInput.mock.calls.at(-1)![0][1].y).toBe(0.5);
  });
});

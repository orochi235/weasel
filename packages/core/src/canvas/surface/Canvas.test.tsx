import { describe, expect, it, vi, beforeAll } from 'vitest';
import { render, fireEvent, createEvent } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { RenderLayer } from 'core/layers/render';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { stubCanvasContext } from '../testing/stubCanvasContext';

beforeAll(stubCanvasContext);

describe('<Canvas>', () => {
  it('renders a <canvas> element with the configured dimensions', () => {
    const { container } = render(<Canvas width={123} height={45} layers={{}} />);
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas!.style.getPropertyValue('--wzl-surface-width')).toBe('123px');
    expect(canvas!.style.getPropertyValue('--wzl-surface-height')).toBe('45px');
    expect(canvas!.getAttribute('tabindex')).toBe('0');
  });

  it('leaves drawing buffer dimensions to the renderer when a size starts filling', () => {
    const { container, rerender } = render(<Canvas width={200} height={100} layers={{}} />);
    const canvas = container.querySelector('canvas')!;
    canvas.width = 400;
    canvas.height = 200;
    rerender(<Canvas height={100} layers={{}} />);
    expect([canvas.width, canvas.height]).toEqual([400, 200]);
  });

  it('reports only committed dimensions when the filling axis changes', () => {
    const layout = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLCanvasElement) {
      const width = Number.parseFloat(this.style.getPropertyValue('--wzl-surface-width')) || 300;
      const height = Number.parseFloat(this.style.getPropertyValue('--wzl-surface-height')) || 200;
      return new DOMRect(0, 0, width, height);
    });
    const onResize = vi.fn();
    try {
      const { rerender } = render(<Canvas width={100} layers={{}} onResize={onResize} />);
      rerender(<Canvas height={50} layers={{}} onResize={onResize} />);
      rerender(<Canvas width={100} layers={{}} onResize={onResize} />);
      expect(onResize.mock.calls.map(([size]) => size)).toEqual([
        { width: 100, height: 200 }, { width: 300, height: 50 }, { width: 100, height: 200 },
      ]);
    } finally {
      layout.mockRestore();
    }
  });

  it('forwards a ref exposing CanvasExtensionApi', () => {
    const ref = createRef<CanvasExtensionApi>();
    render(<Canvas ref={ref} width={50} height={50} layers={{}} />);
    expect(typeof ref.current?.requestRedraw).toBe('function');
    expect(typeof ref.current?.registerLayer).toBe('function');
  });

  // `<Canvas>` no longer carries select's routing: the tool declares bindings,
  // and bindings are dispatched by `useGestureDispatcher` (mounted by
  // `<SceneCanvas>`), not by the tool-routing dispatcher this file drives.
  // Select's own behavior — applyClick on a body press, topmost collapse,
  // modifier hand-through — is covered directly in
  // `@weasel-js/editing`'s `tools/select/useSelectTool.*.test.tsx`.

  it('maps input into the painted frame when CSS stretches the canvas', () => {
    const ref = createRef<CanvasExtensionApi>();
    const { container } = render(<Canvas ref={ref} width={400} height={200} layers={{}}
      style={{ width: 200, height: 300 }} />);
    const canvas = container.querySelector('canvas')!;
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 200, 300));
    expect(ref.current!.clientToWorld(120, 180)).toEqual([200, 100]);
  });

  it('passes className and style through', () => {
    const { container } = render(
      <Canvas width={10} height={10} layers={{}} className="x" style={{ display: 'block' }} />,
    );
    const canvas = container.querySelector('canvas')!;
    expect(canvas.classList.contains('x')).toBe(true);
    expect(canvas.style.display).toBe('block');
  });

  it('forwards onFocus and onBlur from the canvas element', () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const { container } = render(
      <Canvas width={10} height={10} layers={{}} onFocus={onFocus} onBlur={onBlur} />,
    );
    const canvas = container.querySelector('canvas')!;
    fireEvent.focus(canvas);
    expect(onFocus).toHaveBeenCalledTimes(1);
    fireEvent.blur(canvas);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('layer.onUncapturedMove fires on pointermove when no gesture is captured', () => {
    const moveSpy = vi.fn();
    const layer: RenderLayer<unknown> = {
      id: 'tracker', label: 'tracker', space: 'screen',
      draw: () => [],
      onUncapturedMove: moveSpy,
    };
    const ref = createRef<CanvasExtensionApi>();
    const { container } = render(
      <Canvas
        ref={ref}
        width={100} height={100}
        layers={{ custom: { layer } }}
        worldToClient={(_canvas, x, y) => [x, y]}
          clientToWorld={(_canvas, cx, cy) => [cx, cy]}
      />
    );
    const canvas = container.querySelector('canvas')!;
    // Use createEvent + defineProperty pattern — jsdom's PointerEvent ignores
    // clientX/Y from the init dict shorthand (same pattern as other Canvas tests).
    const ev = createEvent.pointerMove(canvas);
    Object.defineProperty(ev, 'clientX', { value: 30 });
    Object.defineProperty(ev, 'clientY', { value: 40 });
    fireEvent(canvas, ev);
    expect(moveSpy).toHaveBeenCalled();
    const call = moveSpy.mock.calls[0];
    expect(call[0]).toBe(30);  // worldX
    expect(call[1]).toBe(40);  // worldY
  });

  it('layer.onUncapturedLeave fires on pointerleave', () => {
    const leaveSpy = vi.fn();
    const layer: RenderLayer<unknown> = {
      id: 'tracker', label: 'tracker', space: 'screen',
      draw: () => [],
      onUncapturedLeave: leaveSpy,
    };
    const ref = createRef<CanvasExtensionApi>();
    const { container } = render(
      <Canvas
        ref={ref}
        width={100} height={100}
        layers={{ custom: { layer } }}
      />
    );
    const canvas = container.querySelector('canvas')!;
    fireEvent.pointerLeave(canvas);
    expect(leaveSpy).toHaveBeenCalled();
  });

  it('layer.onUncapturedMove is suppressed while a pointer is held', () => {
    // `onUncapturedMove` means "hover", so it stands down while a button is
    // down. That used to be decided by asking the tool dispatcher whether a
    // gesture was in flight; `<Canvas>` tracks the press itself now.
    const moveSpy = vi.fn();
    const layer: RenderLayer<unknown> = {
      id: 'tracker', label: 'tracker', space: 'screen',
      draw: () => [],
      onUncapturedMove: moveSpy,
    };
    const { container } = render(
      <Canvas width={100} height={100} layers={{ tracker: { layer } }} />,
    );
    const canvas = container.querySelector('canvas')!;

    fireEvent.pointerMove(canvas, { clientX: 10, clientY: 20 });
    expect(moveSpy).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(canvas, { clientX: 10, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 30, clientY: 40 });
    expect(moveSpy).toHaveBeenCalledTimes(1);

    fireEvent.pointerUp(canvas, { clientX: 30, clientY: 40, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 50, clientY: 60 });
    expect(moveSpy).toHaveBeenCalledTimes(2);
  });
});

it('retires swapped and removed canvas refs and preserves refs overwritten by another owner', () => {
  const first = { helpersRef: createRef<import('../viewWiring/useViewHelpers').CanvasHelpers<unknown>>(), debugSinkRef: createRef<import('../../debug/types').CanvasDebugSink>() };
  const second = { helpersRef: createRef<import('../viewWiring/useViewHelpers').CanvasHelpers<unknown>>(), debugSinkRef: createRef<import('../../debug/types').CanvasDebugSink>() };
  const canvas = (refs = {}) => <Canvas width={10} height={10} layers={{}} debug={{ layers: true }} {...refs} />;
  const { rerender, unmount } = render(canvas(first));
  expect(first.helpersRef.current).not.toBeNull();
  expect(first.debugSinkRef.current).not.toBeNull();
  rerender(canvas(second));
  expect(first.helpersRef.current).toBeNull();
  expect(first.debugSinkRef.current).toBeNull();
  const replacement = { ...second.helpersRef.current! };
  second.helpersRef.current = replacement;
  rerender(canvas());
  expect(second.helpersRef.current).toBe(replacement);
  expect(second.debugSinkRef.current).toBeNull();
  rerender(canvas(first));
  unmount();
  expect(first.helpersRef.current).toBeNull();
  expect(first.debugSinkRef.current).toBeNull();
});

it('publishes both canvas refs after Strict Mode replays layout effects', () => {
  const helpersRef = createRef<import('../viewWiring/useViewHelpers').CanvasHelpers<unknown>>();
  const debugSinkRef = createRef<import('../../debug/types').CanvasDebugSink>();
  render(<StrictMode><Canvas width={10} height={10} layers={{}} debug={{ layers: true }} helpersRef={helpersRef} debugSinkRef={debugSinkRef} /></StrictMode>);
  expect(helpersRef.current).not.toBeNull();
  expect(debugSinkRef.current).not.toBeNull();
});

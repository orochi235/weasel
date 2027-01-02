/**
 * `<Canvas>` under `paintInto` / `inputElement`: the ref handle and the input
 * plumbing when the element painted into is not the element input comes from.
 *
 * jsdom cannot paint, so nothing here asserts pixels — the real-GL guards for
 * that live in `tests/visual/tiled-surface.spec.ts`. What jsdom *can* see is
 * which element each role resolved to, which is the whole subject of this arc.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef } from 'react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { CanvasExtensionApi } from '../extension/canvasExtension';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

describe('<Canvas> ref handle: element vs surface', () => {
  it('attached, element and surface are both the canvas it rendered', async () => {
    const ref = createRef<CanvasExtensionApi>();
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(<Canvas ref={ref} width={200} height={200} layers={{}} />));
    });
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(ref.current?.element).toBe(canvas);
    expect(ref.current?.surface).toBe(canvas);
  });

  it('detached, element is the input box and surface is the canvas painted into', async () => {
    const ref = createRef<CanvasExtensionApi>();
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);

    await act(async () => {
      render(
        <Canvas
          ref={ref}
          width={200}
          height={200}
          layers={{}}
          paintInto={{ canvas: shared, x: 40, y: 10 }}
          inputElement={input}
        />,
      );
    });

    expect(ref.current?.element).toBe(input);
    expect(ref.current?.surface).toBe(shared);

    shared.remove();
    input.remove();
  });
});

describe('<Canvas> ref handle: getSurfaceRect', () => {
  it('attached, is the whole canvas', async () => {
    const ref = createRef<CanvasExtensionApi>();
    await act(async () => {
      render(<Canvas ref={ref} width={200} height={150} layers={{}} />);
    });
    expect(ref.current?.getSurfaceRect()).toEqual({ x: 0, y: 0, width: 200, height: 150 });
  });

  it('detached, is the pane rect and follows a pane that moves', async () => {
    const ref = createRef<CanvasExtensionApi>();
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);
    const pane = (x: number) => (
      <Canvas
        ref={ref}
        width={380}
        height={360}
        layers={{}}
        paintInto={{ canvas: shared, x, y: 20 }}
        inputElement={input}
      />
    );

    let rerender!: (ui: React.ReactElement) => void;
    await act(async () => { ({ rerender } = render(pane(420))); });
    const api = ref.current!;
    expect(api.getSurfaceRect()).toEqual({ x: 420, y: 20, width: 380, height: 360 });

    // Read through the handle already held: a consumer that captured it once
    // must still see where the next paint goes.
    await act(async () => { rerender(pane(40)); });
    expect(api.getSurfaceRect()).toEqual({ x: 40, y: 20, width: 380, height: 360 });

    shared.remove();
    input.remove();
  });
});

describe('<Canvas> detached client→world', () => {
  it('measures the input element, not the canvas painted into', async () => {
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);

    // The pane sits 400px into the shared surface. If a conversion measured
    // the surface instead of the box, the x it reports would be off by 400.
    shared.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 820, height: 400, right: 820, bottom: 400 }) as DOMRect;
    input.getBoundingClientRect = () =>
      ({ left: 400, top: 0, width: 380, height: 360, right: 780, bottom: 360 }) as DOMRect;

    const seen: HTMLElement[] = [];
    await act(async () => {
      render(
        <Canvas
          width={380}
          height={360}
          layers={{}}
          paintInto={{ canvas: shared, x: 400, y: 0 }}
          inputElement={input}
          worldToClient={(el, x, y) => {
            const r = el.getBoundingClientRect();
            return [x + r.left, y + r.top];
          }}
          clientToWorld={(el, cx, cy) => {
            seen.push(el);
            const r = el.getBoundingClientRect();
            return [cx - r.left, cy - r.top];
          }}
        />,
      );
    });

    await act(async () => {
      input.dispatchEvent(
        new PointerEvent('pointermove', { clientX: 450, clientY: 30, bubbles: true }),
      );
    });

    expect(seen.length).toBeGreaterThan(0);
    for (const el of seen) expect(el).toBe(input);

    shared.remove();
    input.remove();
  });
});

describe('<Canvas> detached focus', () => {
  it.each(['attached', 'detached', 'late input'])('reports focus taken by the ref with %s', (mode) => {
    const input = document.createElement('div');
    input.tabIndex = 0;
    document.body.append(input);
    const onFocus = vi.fn();
    const ref = (api: CanvasExtensionApi | null) => { api?.element?.focus(); };
    const pane = (element: HTMLElement | null) => (
      <Canvas ref={ref} width={200} height={200} layers={{}} onFocus={onFocus}
        paintInto={{ canvas: null, x: 0, y: 0 }} inputElement={element} />
    );
    try {
      if (mode === 'attached') {
        render(<Canvas ref={ref} width={200} height={200} layers={{}} onFocus={onFocus} />);
      } else {
        const { rerender } = render(pane(mode === 'late input' ? null : input));
        if (mode === 'late input') rerender(pane(input));
      }
      expect(onFocus).toHaveBeenCalledTimes(1);
    } finally {
      input.remove();
    }
  });

  it('reports focus and blur of the input element', async () => {
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    input.tabIndex = 0;
    document.body.append(shared, input);
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    await act(async () => {
      render(
        <Canvas
          width={200}
          height={200}
          layers={{}}
          paintInto={{ canvas: shared, x: 0, y: 0 }}
          inputElement={input}
          onFocus={onFocus}
          onBlur={onBlur}
        />,
      );
    });

    input.focus();
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onFocus.mock.calls[0]![0].target).toBe(input);
    input.blur();
    expect(onBlur).toHaveBeenCalledTimes(1);

    shared.remove();
    input.remove();
  });

  it('stops listening to an input element it is moved off', async () => {
    const shared = document.createElement('canvas');
    const first = document.createElement('div');
    const second = document.createElement('div');
    first.tabIndex = 0;
    second.tabIndex = 0;
    document.body.append(shared, first, second);
    const onFocus = vi.fn();
    const pane = (input: HTMLElement) => (
      <Canvas
        width={200}
        height={200}
        layers={{}}
        paintInto={{ canvas: shared, x: 0, y: 0 }}
        inputElement={input}
        onFocus={onFocus}
      />
    );
    let rerender!: (ui: React.ReactElement) => void;
    await act(async () => { ({ rerender } = render(pane(first))); });
    await act(async () => { rerender(pane(second)); });

    first.focus();
    expect(onFocus).not.toHaveBeenCalled();
    second.focus();
    expect(onFocus).toHaveBeenCalledTimes(1);

    shared.remove();
    first.remove();
    second.remove();
  });
});

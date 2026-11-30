import { useEffect, useRef, type ComponentProps } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RenderLayer } from '@weasel-js/core';

/** Each mounted panel's shader layer, by the panel holding it. */
const layers = vi.hoisted(() => new Map<object, RenderLayer<unknown>>());
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  function SceneCanvas(props: ComponentProps<typeof core.SceneCanvas>) {
    const token = useRef({}).current;
    const layer = (props.layers?.shader as { layer: RenderLayer<unknown> } | undefined)?.layer;
    if (layer) layers.set(token, layer);
    useEffect(() => () => { layers.delete(token); }, [token]);
    return <core.SceneCanvas {...props} />;
  }
  return { ...core, SceneCanvas };
});

const images = vi.hoisted(() => [] as { onload: (() => void) | null; onerror: (() => void) | null }[]);
vi.stubGlobal('Image', class {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src = '';
  width = 1;
  height = 1;
  constructor() { images.push(this); }
});

const { CustomShaderDemo } = await import('../CustomShaderDemo');

const DIMS = { width: 240, height: 240 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } } as never;
const layersOf = (id: string) => [...layers.values()].filter((l) => l.id === id);
const draws = (l: RenderLayer<unknown>) => (l.draw(undefined, VIEW, DIMS as never) as unknown[]).length;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('CustomShaderDemo', () => {
  it('draws the Ripple panel when the texture arrives between its render and its effect', async () => {
    render(<CustomShaderDemo />);
    const img = images.at(-1)!;
    function LoadNow() {
      img.onload?.();
      return null;
    }
    render(<><CustomShaderDemo /><LoadNow /></>);
    await act(async () => {});
    expect(layersOf('shader-ripple').map(draws)).toEqual([1, 1]);
  });

  it.each([
    ['Plasma', 0, { type: 'pointermove', pointerType: 'mouse', buttons: 0 }],
    ['Ripple', 1, { type: 'pointerdown', pointerType: 'mouse', buttons: 1 }],
  ])('repaints %s on pointer input while ?frozenTime holds the clock', (title, index, { type, ...init }) => {
    const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
    proto.setPointerCapture = vi.fn();
    proto.releasePointerCapture = vi.fn();
    window.history.replaceState(null, '', '?frozenTime=2');
    const { container } = render(<CustomShaderDemo />);
    const repaint = vi.fn();
    const [layer] = layersOf(`shader-${title.toLowerCase()}`);
    const off = layer!.subscribe!(repaint);
    act(() => {
      container.querySelectorAll('canvas')[index]!.dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX: 30, clientY: 40, pointerId: 1, ...init }),
      );
    });
    off();
    expect(repaint).toHaveBeenCalled();
  });
});

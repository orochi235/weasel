/**
 * A labkit camera on weasel's dispatcher: drag pans by the screen delta, the
 * zoom range holds with the opening zoom kept reachable, and the pointer is
 * published in the instrument's world.
 */

import { act, render } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { createPointerStore, PointerContextProvider } from '@weasel-js/routing/react';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ViewTransform2D } from '../instrument/types';
import { type CameraView, STAGE_VIEW_ID, useCameraView } from './CameraInput';
import { CanvasStack } from './CanvasStack';
import { Stage } from './Stage';
import { DEFAULT_FRAME } from './worldSpec';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  proto.hasPointerCapture = vi.fn(() => true);
});

function lastOf<T>(list: readonly T[]): T {
  const item = list[list.length - 1];
  if (item === undefined) throw new Error('nothing recorded');
  return item;
}

function pointer(el: Element, type: string, x: number, y: number, buttons = 1) {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
    }),
  );
}

function mountStage(initial: ViewTransform2D, opts: { minZoom?: number; maxZoom?: number } = {}) {
  const seen: ViewTransform2D[] = [];
  function Host() {
    const [view, setView] = useState(initial);
    return (
      <Stage
        size={{ width: 100, height: 100 }}
        view={view}
        onViewChange={(v) => {
          seen.push(v);
          setView(v);
        }}
        {...opts}
      >
        <div />
      </Stage>
    );
  }
  const { container } = render(<Host />);
  const host = container.querySelector('.lk-stage') as HTMLElement;
  return { host, seen };
}

describe('camera input', () => {
  it('pans by the screen delta of a drag', () => {
    const { host, seen } = mountStage({ zoom: 2, pan: { x: 10, y: 20 } });
    act(() => {
      pointer(host, 'pointerdown', 50, 50);
      pointer(host, 'pointermove', 60, 55);
      pointer(host, 'pointermove', 80, 70);
      pointer(host, 'pointerup', 80, 70, 0);
    });
    const last = lastOf(seen);
    expect(last.zoom).toBeCloseTo(2);
    expect(last.pan.x).toBeCloseTo(40);
    expect(last.pan.y).toBeCloseTo(40);
  });

  it('stops the zoom at the bound, anchored on the pointer', () => {
    const { host, seen } = mountStage({ zoom: 1, pan: { x: 0, y: 0 } }, { maxZoom: 1.2 });
    act(() => {
      host.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: -2000,
          clientX: 40,
          clientY: 30,
        }),
      );
    });
    const last = lastOf(seen);
    expect(last.zoom).toBeCloseTo(1.2);
    // The world point under (40, 30) stayed there.
    expect((40 - last.pan.x) / last.zoom).toBeCloseTo(40);
    expect((30 - last.pan.y) / last.zoom).toBeCloseTo(30);
  });

  it('keeps the opening zoom reachable past a narrower range', () => {
    const { host, seen } = mountStage({ zoom: 4, pan: { x: 0, y: 0 } }, { maxZoom: 2 });
    act(() => {
      host.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: 100,
          clientX: 0,
          clientY: 0,
        }),
      );
    });
    // Zooming out from 4 lands between 2 and 4, not snapped to 2.
    expect(lastOf(seen).zoom).toBeGreaterThan(2);
  });

  it('keeps a zoom placed after mount when the next drag pans', () => {
    const seen: ViewTransform2D[] = [];
    let place: (v: ViewTransform2D) => void = () => {};
    function Host() {
      const [view, setView] = useState<ViewTransform2D>({ zoom: 1, pan: { x: 0, y: 0 } });
      place = setView;
      return (
        <Stage
          size={{ width: 100, height: 100 }}
          view={view}
          onViewChange={(v) => {
            seen.push(v);
            setView(v);
          }}
        >
          <div />
        </Stage>
      );
    }
    const { container } = render(<Host />);
    const host = container.querySelector('.lk-stage') as HTMLElement;
    // A fit computed once the size is known, below the default floor of 0.1.
    act(() => place({ zoom: 0.05, pan: { x: 0, y: 0 } }));
    act(() => {
      pointer(host, 'pointerdown', 50, 50);
      pointer(host, 'pointermove', 80, 50);
      pointer(host, 'pointerup', 80, 50, 0);
    });
    expect(lastOf(seen).zoom).toBe(0.05);
  });

  it("publishes the pointer in the instrument's world as the stage", () => {
    const store = createPointerStore();
    const { container } = render(
      <PointerContextProvider store={store}>
        <CanvasStack
          layers={[]}
          view={{ zoom: 2, pan: { x: 0, y: 0 } }}
          onViewChange={() => {}}
          worldSpec={{ yAxis: 'up' }}
        />
      </PointerContextProvider>,
    );
    const host = container.querySelector('.lk-canvas-stack') as HTMLElement;
    act(() => pointer(host, 'pointermove', 40, 30, 0));
    expect(store.get()?.world).toEqual({ x: 20, y: -15 });
    expect(store.get()?.viewId?.startsWith(STAGE_VIEW_ID)).toBe(true);
  });

  it('reads, writes and clamps through the committed props, never an abandoned render', () => {
    let camera: CameraView | null = null;
    const hostRef = { current: null };
    const committed = vi.fn();
    const abandoned = vi.fn();
    interface ProbeProps {
      view: ViewTransform2D;
      onViewChange: (v: ViewTransform2D) => void;
      maxZoom: number;
    }
    function Probe(props: ProbeProps) {
      camera = useCameraView({ ...props, frame: DEFAULT_FRAME, hostRef });
      return null;
    }
    renderThenAbandon<ProbeProps>(
      { view: { zoom: 1, pan: { x: 0, y: 0 } }, onViewChange: committed, maxZoom: 4 },
      { view: { zoom: 2, pan: { x: 50, y: 50 } }, onViewChange: abandoned, maxZoom: 8 },
      (p) => <Probe {...p} />,
    );
    const cam = camera as unknown as CameraView;
    expect(cam.get().scale.x).toBe(1);
    expect(cam.zoomRange().max).toBe(4);
    act(() => cam.set(cam.get()));
    expect(abandoned).not.toHaveBeenCalled();
    expect(committed).toHaveBeenCalledTimes(1);
  });

  it('leaves a press to the content when it takes no pointer gesture', () => {
    // A proxy: jsdom does not retarget a click after a capture, so what can fail is the capture itself.
    const capture = HTMLElement.prototype.setPointerCapture as ReturnType<typeof vi.fn>;
    const { container } = render(
      <Stage
        size={{ width: 100, height: 100 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
        gestures={{ drag: false, pinch: false }}
      >
        <div className="lk-test-button" />
      </Stage>,
    );
    capture.mockClear();
    const button = container.querySelector('.lk-test-button') as HTMLElement;
    act(() => {
      pointer(button, 'pointerdown', 50, 50);
      pointer(button, 'pointerup', 50, 50, 0);
    });
    expect(capture).not.toHaveBeenCalled();
  });

  it('draws the crosshair on a second stack while the pointer is over the first', () => {
    const store = createPointerStore();
    const stack = (name: string) => (
      <CanvasStack
        className={name}
        layers={[]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
      />
    );
    const { container } = render(
      <PointerContextProvider store={store}>
        {stack('lk-test-first')}
        {stack('lk-test-second')}
      </PointerContextProvider>,
    );
    const first = container.querySelector('.lk-test-first') as HTMLElement;
    act(() => pointer(first, 'pointermove', 40, 30, 0));
    expect(first.querySelector('.lk-linked-cursor')).toBeNull();
    expect(container.querySelector('.lk-test-second .lk-linked-cursor')).not.toBeNull();
  });

  it('pans the stage, not a canvas stack inside it, on a drag outside the stack', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { container } = render(
      <Stage
        size={{ width: 200, height: 200 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={outer}
      >
        <CanvasStack layers={[]} view={{ zoom: 1, pan: { x: 0, y: 0 } }} onViewChange={inner} />
        <div className="lk-test-outside" />
      </Stage>,
    );
    const outside = container.querySelector('.lk-test-outside') as HTMLElement;
    act(() => {
      pointer(outside, 'pointerdown', 150, 150);
      pointer(outside, 'pointermove', 170, 160);
      pointer(outside, 'pointerup', 170, 160, 0);
    });
    expect(inner).not.toHaveBeenCalled();
    expect(outer).toHaveBeenCalled();
  });

  it('pans the outer stage, not a stage inside it, on a drag on the outer one', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { container } = render(
      <Stage
        size={{ width: 200, height: 200 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={outer}
      >
        <Stage
          size={{ width: 50, height: 50 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={inner}
        />
        <div className="lk-test-outer-bare" />
      </Stage>,
    );
    const outside = container.querySelector('.lk-test-outer-bare') as HTMLElement;
    act(() => {
      pointer(outside, 'pointerdown', 150, 150);
      pointer(outside, 'pointermove', 170, 160);
      pointer(outside, 'pointerup', 170, 160, 0);
    });
    expect(inner).not.toHaveBeenCalled();
    expect(outer).toHaveBeenCalled();
  });
  it("runs none of an enclosing stage's gestures on a nested stage that turns them off", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    const { container } = render(
      <Stage
        size={{ width: 200, height: 200 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={outer}
      >
        <Stage
          size={{ width: 50, height: 50 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={inner}
          gestures={{ drag: false, wheel: false, pinch: false }}
        >
          <div className="lk-test-inner-art" />
        </Stage>
      </Stage>,
    );
    const art = container.querySelector('.lk-test-inner-art') as HTMLElement;
    act(() => {
      pointer(art, 'pointerdown', 20, 20);
      pointer(art, 'pointermove', 40, 30);
      pointer(art, 'pointerup', 40, 30, 0);
      art.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: -200,
          clientX: 20,
          clientY: 20,
        }),
      );
    });
    // The outer stage's drag and wheel are registered in the scope above; the inner camera must not run them.
    expect(inner).not.toHaveBeenCalled();
  });
});

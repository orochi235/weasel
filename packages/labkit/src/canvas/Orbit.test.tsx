/**
 * `<Orbit>`: the 3D camera's gestures reach the camera through the dispatcher,
 * inside its limits, and each one it is told to leave alone reaches the page.
 */

import { act, render } from '@testing-library/react';
import { type Camera3d, createCamera, panBy } from '@weasel-js/kernel3d';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { CameraView } from './CameraInput';
import type { CameraGestures } from './cameraGestures';
import { CameraPublishContext } from './cameraRegistry';
import { Orbit, type OrbitProps } from './Orbit';

beforeAll(() => {
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  proto.hasPointerCapture = vi.fn(() => true);
});

const OPEN = createCamera({ distance: 10, yaw: 0.2, pitch: 0.3 });
const HOME = createCamera({ distance: 10 });

function mount(gestures?: CameraGestures, extra: Partial<OrbitProps> = {}) {
  const seen: Camera3d[] = [];
  const published: CameraView[] = [];
  function Host() {
    const [view, setView] = useState(OPEN);
    return (
      <Orbit
        view={view}
        onViewChange={(v) => {
          seen.push(v);
          setView(v);
        }}
        home={() => HOME}
        {...(gestures ? { gestures } : {})}
        {...extra}
      >
        <div />
      </Orbit>
    );
  }
  const { container } = render(
    <CameraPublishContext.Provider
      value={(camera) => {
        published.push(camera);
        return () => {};
      }}
    >
      <Host />
    </CameraPublishContext.Provider>,
  );
  const host = container.querySelector('.lk-orbit') as HTMLElement;
  return { host, seen, last: () => seen.at(-1), published };
}

/** The element around the scene, which carries the camera's touch policy. */
function sceneOf(host: Element): HTMLElement {
  return host.querySelector('.lk-orbit__scene') as HTMLElement;
}

function pointer(el: Element, type: string, x: number, y: number, init: PointerEventInit = {}) {
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: x,
      clientY: y,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      ...init,
    }),
  );
}

function drag(host: Element, init: PointerEventInit = {}) {
  act(() => {
    pointer(host, 'pointerdown', 50, 50, init);
    pointer(host, 'pointermove', 70, 60, init);
    pointer(host, 'pointermove', 90, 70, init);
    pointer(host, 'pointerup', 90, 70, init);
  });
}

/** Dispatches a wheel and returns whether the camera claimed it. */
function wheel(host: Element, init: WheelEventInit = {}): boolean {
  const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100, ...init });
  act(() => {
    host.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

describe('<Orbit>', () => {
  it('turns on a drag, from the camera the drag began on', () => {
    const { host, last } = mount();
    drag(host);
    expect(last()?.yaw).toBeLessThan(OPEN.yaw);
    expect(last()?.pitch).toBeGreaterThan(OPEN.pitch);
    expect(last()?.distance).toBe(OPEN.distance);
    expect(last()?.target).toEqual(OPEN.target);
  });

  it('pans the target on a Shift+drag, leaving the angles', () => {
    const { host, last } = mount();
    drag(host, { shiftKey: true });
    expect(last()?.yaw).toBe(OPEN.yaw);
    expect(last()?.target).not.toEqual(OPEN.target);
  });

  it('pans across the screen of a scene whose up it is given', () => {
    const z = { x: 0, y: 0, z: 1 };
    const { host, last } = mount(undefined, { up: z });
    drag(host, { shiftKey: true });
    // jsdom lays nothing out, so the pane reads as 1 px tall.
    expect(last()?.target).toEqual(panBy(OPEN, 40, 20, 1, z).target);
  });

  it('dollies on the wheel and on a trackpad pinch, and claims both', () => {
    const { host, last } = mount();
    expect(wheel(host)).toBe(true);
    const out = last()?.distance ?? 0;
    expect(out).toBeGreaterThan(OPEN.distance);
    expect(wheel(host, { ctrlKey: true, deltaY: -100 })).toBe(true);
    expect(last()?.distance).toBeLessThan(out);
  });

  it('holds the distance inside its limits', () => {
    const { host, last } = mount(undefined, { limits: { maxDistance: 11 } });
    for (let i = 0; i < 10; i++) wheel(host);
    expect(last()?.distance).toBe(11);
  });

  it('goes home on a double click', () => {
    const { host, last } = mount();
    act(() => {
      pointer(host, 'pointerdown', 50, 50);
      pointer(host, 'pointerup', 50, 50);
      pointer(host, 'pointerdown', 50, 50);
      pointer(host, 'pointerup', 50, 50);
    });
    expect(last()).toEqual(HOME);
  });

  it('leaves the page what it is told not to take', () => {
    const { host, seen } = mount({ drag: false, wheel: false, pinch: false, home: false });
    expect(wheel(host)).toBe(false);
    drag(host);
    expect(seen).toEqual([]);
    expect(sceneOf(host).dataset.lkTouch).toBe('auto');
  });

  it('keeps the trackpad pinch when told to leave every press alone', () => {
    const { host, seen } = mount({ drag: false, home: false, pinch: 'trackpad' });
    expect(wheel(host, { ctrlKey: true })).toBe(true);
    expect(seen).toHaveLength(1);
    drag(host);
    expect(seen).toHaveLength(1);
    expect(sceneOf(host).dataset.lkTouch).toBe('auto');
  });

  it('takes its gestures on the viewport it is given, and leaves the rest of its element', () => {
    const seen: Camera3d[] = [];
    function Host() {
      const [view, setView] = useState(OPEN);
      const [pane, setPane] = useState<HTMLElement | null>(null);
      return (
        <Orbit
          view={view}
          onViewChange={(v) => {
            seen.push(v);
            setView(v);
          }}
          viewport={pane}
        >
          <div data-testid="toolbar" />
          <div data-testid="pane" ref={setPane} />
        </Orbit>
      );
    }
    const { container } = render(<Host />);
    const toolbar = container.querySelector('[data-testid=toolbar]') as HTMLElement;
    const pane = container.querySelector('[data-testid=pane]') as HTMLElement;
    expect(wheel(toolbar)).toBe(false);
    expect(seen).toEqual([]);
    expect(wheel(pane)).toBe(true);
    expect(seen).toHaveLength(1);
    expect(pane.dataset.lkTouch).toBe('none');
    expect((container.querySelector('.lk-orbit') as HTMLElement).dataset.lkTouch).toBeUndefined();
  });

  it('publishes itself as a zoom the lab chrome can read and drive', () => {
    const { published, last } = mount();
    const camera = published.at(-1) as CameraView;
    expect(camera.zoomOf(OPEN)).toBeCloseTo(1);
    expect(camera.zoomOf({ zoom: 1, pan: { x: 0, y: 0 } })).toBeNull();
    act(() => camera.set({ x: 0, y: 0, scale: { x: 2, y: 2 } }));
    expect(last()?.distance).toBeCloseTo(5);
    expect(last()?.yaw).toBe(OPEN.yaw);
    expect(camera.zoomRange()).toEqual({ min: 10 / 500, max: 10 / 0.5 });
  });

  it('zooms without tilting a controlled view whose pitch its narrowed limits no longer allow', () => {
    const { published, last } = mount(undefined, { limits: { maxPitch: 0.1 } });
    const camera = published.at(-1) as CameraView;
    act(() => camera.set({ x: 0, y: 0, scale: { x: 2, y: 2 } }));
    expect(last()?.distance).toBeCloseTo(5);
    expect(last()?.pitch).toBe(OPEN.pitch);
  });

  it('leaves a double click alone with no home to go to', () => {
    for (const home of [undefined, () => null]) {
      const { host, seen } = mount(undefined, { home });
      act(() => {
        pointer(host, 'pointerdown', 50, 50);
        pointer(host, 'pointerup', 50, 50);
        pointer(host, 'pointerdown', 50, 50);
        pointer(host, 'pointerup', 50, 50);
      });
      expect(seen).toEqual([]);
    }
  });

  it('keeps the touch policy on the scene and outside the overlay', () => {
    const { getByText } = render(
      <Orbit view={OPEN} onViewChange={() => {}} overlay={<button type="button">Overlay</button>}>
        <div>Scene</div>
      </Orbit>,
    );
    expect(getByText('Scene').closest('[data-lk-touch]')).not.toBeNull();
    expect(getByText('Overlay').closest('[data-lk-touch]')).toBeNull();
  });

  it('keeps the opening zoom reference when the viewport changes', () => {
    const cameras: CameraView[] = [];
    const publish = (camera: CameraView) => {
      cameras.push(camera);
      return () => {};
    };
    const orbit = (view: Camera3d, viewport: HTMLElement) => (
      <CameraPublishContext.Provider value={publish}>
        <Orbit view={view} onViewChange={() => {}} viewport={viewport} />
      </CameraPublishContext.Provider>
    );
    const first = document.createElement('div');
    const second = document.createElement('div');
    const { rerender } = render(orbit(OPEN, first));
    expect(cameras.at(-1)?.get().scale.x).toBe(1);
    const closer = { ...OPEN, distance: 5 };
    rerender(orbit(closer, first));
    expect(cameras.at(-1)?.get().scale.x).toBe(2);
    rerender(orbit(closer, second));
    expect(cameras.at(-1)?.get().scale.x).toBe(2);
  });

  it("puts back the touch policy a caller's viewport had when it leaves", () => {
    const pane = document.createElement('div');
    pane.setAttribute('data-lk-touch', 'pan-y');
    document.body.append(pane);
    const { unmount } = render(
      <Orbit view={OPEN} onViewChange={() => {}} viewport={pane}>
        <div />
      </Orbit>,
    );
    expect(pane.dataset.lkTouch).toBe('none');
    unmount();
    expect(pane.dataset.lkTouch).toBe('pan-y');
    pane.remove();
  });

  it('dollies about the point under the wheel inside a scaled viewport', () => {
    const { host, last } = mount();
    // Laid out at 400 × 300 and shown at twice that by an ancestor transform.
    Object.defineProperty(host, 'offsetWidth', { configurable: true, value: 400 });
    Object.defineProperty(host, 'offsetHeight', { configurable: true, value: 300 });
    host.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
    wheel(host, { clientX: 400, clientY: 300, deltaY: -100 });
    const after = last();
    if (!after) throw new Error('no dolly');
    expect(after.distance).toBeLessThan(OPEN.distance);
    // The visible center is the pane's middle, so the target does not slide.
    expect(after.target.x).toBeCloseTo(OPEN.target.x);
    expect(after.target.y).toBeCloseTo(OPEN.target.y);
    expect(after.target.z).toBeCloseTo(OPEN.target.z);
  });

  it('reports a size an ancestor transform changed once the page says so', () => {
    const onResize = vi.fn();
    const { host } = mount(undefined, { onResize });
    host.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(onResize).toHaveBeenLastCalledWith({ width: 800, height: 600 });
  });
});

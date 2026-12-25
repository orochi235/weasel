import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import type { ViewTransform2D } from '../instrument/types';
import { Lab } from '../lab/Lab';
import { SurfaceContext } from '../surface/SurfaceContext';
import type { SurfaceHandle } from '../surface/useTiledSurface';
import { CameraWheelContext, createCameraWheels } from './CameraWheelContext';
import { fitStage, Stage } from './Stage';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

function content(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>('.lk-stage__content');
  if (!el) throw new Error('no stage content');
  return el;
}

const zoomOf = (el: HTMLElement): number => Number(el.style.getPropertyValue('--lk-stage-zoom'));

describe('fitStage', () => {
  it('shrinks content that does not fit, and centers it on the short axis', () => {
    expect(fitStage({ width: 400, height: 200 }, { width: 200, height: 200 })).toEqual({
      zoom: 0.5,
      pan: { x: 0, y: 50 },
    });
  });

  it('never enlarges content past its own size', () => {
    expect(fitStage({ width: 100, height: 50 }, { width: 300, height: 150 })).toEqual({
      zoom: 1,
      pan: { x: 100, y: 50 },
    });
  });

  it('answers the identity for an unmeasured viewport', () => {
    expect(fitStage({ width: 100, height: 50 }, { width: 0, height: 0 })).toEqual({
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
  });
});

describe('<Stage>', () => {
  it('draws its content through the camera', async () => {
    const { container } = await renderSettled(
      <Stage
        size={{ width: 300, height: 100 }}
        view={{ zoom: 2, pan: { x: 10, y: 20 } }}
        onViewChange={() => {}}
      >
        <div data-testid="art" />
      </Stage>,
      { wrapper: withIcons },
    );
    const el = content(container);
    expect(el).toContainElement(screen.getByTestId('art'));
    expect(zoomOf(el)).toBe(2);
    expect(el.style.getPropertyValue('--lk-stage-x')).toBe('10px');
    expect(el.style.getPropertyValue('--lk-stage-y')).toBe('20px');
    expect(el.style.getPropertyValue('--lk-stage-w')).toBe('300px');
    expect(el.style.getPropertyValue('--lk-stage-h')).toBe('100px');
  });

  it('zooms on the wheel', async () => {
    function Host() {
      const [view, setView] = useState<ViewTransform2D>({ zoom: 1, pan: { x: 0, y: 0 } });
      return (
        <Stage size={{ width: 100, height: 100 }} view={view} onViewChange={setView}>
          <div />
        </Stage>
      );
    }
    const { container } = await renderSettled(<Host />, { wrapper: withIcons });
    const host = container.querySelector('.lk-stage');
    if (!host) throw new Error('no stage');
    fireEvent.wheel(host, { deltaY: -200, clientX: 0, clientY: 0 });
    expect(zoomOf(content(container))).toBeGreaterThan(1);
  });

  it('zooms on a wheel handed to its camera from outside the stage', async () => {
    // What an annotation target's input box does: it is portalled out of the
    // stage, so its wheel never bubbles here.
    const cameras = createCameraWheels();
    function Host() {
      const [view, setView] = useState<ViewTransform2D>({ zoom: 1, pan: { x: 0, y: 0 } });
      return (
        <CameraWheelContext.Provider value={cameras}>
          <Stage size={{ width: 100, height: 100 }} view={view} onViewChange={setView}>
            <div />
          </Stage>
        </CameraWheelContext.Provider>
      );
    }
    const { container } = await renderSettled(<Host />, { wrapper: withIcons });
    const original = new WheelEvent('wheel', { deltaY: -200, cancelable: true });
    await act(async () => {
      cameras.forward(original, content(container));
    });
    expect(zoomOf(content(container))).toBeGreaterThan(1);
    // The camera took it, so the page must not scroll or pinch-zoom as well.
    expect(original.defaultPrevented).toBe(true);
  });

  it('listens for the wheel actively, so it can keep the page from scrolling', async () => {
    // A proxy: jsdom does not enforce passive listeners, so a preventDefault in
    // a passive one succeeds here and fails in a browser. React registers its
    // wheel listeners passive; asserting the registration is what can fail.
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    const { container } = await renderSettled(
      <Stage
        size={{ width: 100, height: 100 }}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
      >
        <div />
      </Stage>,
      { wrapper: withIcons },
    );
    const host = container.querySelector('.lk-stage');
    const wheel = add.mock.calls.filter(
      (call, i) => call[0] === 'wheel' && add.mock.contexts[i] === host,
    );
    expect(wheel.map((call) => call[2])).toContainEqual(
      expect.objectContaining({ passive: false }),
    );
    add.mockRestore();
  });

  it('tells the surface its tiles moved when the camera does', async () => {
    // A transform moves a tile without resizing anything, which is the one
    // kind of move a ResizeObserver never reports.
    const invalidateRects = vi.fn();
    const surface = { invalidateRects } as unknown as SurfaceHandle;
    const at = (view: ViewTransform2D) => (
      <SurfaceContext.Provider value={surface}>
        <Stage size={{ width: 100, height: 100 }} view={view} onViewChange={() => {}}>
          <div />
        </Stage>
      </SurfaceContext.Provider>
    );
    const { rerender } = await renderSettled(at({ zoom: 1, pan: { x: 0, y: 0 } }), {
      wrapper: withIcons,
    });
    invalidateRects.mockClear();
    rerender(at({ zoom: 1.5, pan: { x: 0, y: 0 } }));
    expect(invalidateRects).toHaveBeenCalled();
  });

  it('tells the surface its tiles moved when the content size changes', async () => {
    // A tile placed against the content's right edge moves with it, and nothing resizes.
    const invalidateRects = vi.fn();
    const surface = { invalidateRects } as unknown as SurfaceHandle;
    const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
    const at = (width: number) => (
      <SurfaceContext.Provider value={surface}>
        <Stage size={{ width, height: 100 }} view={VIEW} onViewChange={() => {}}>
          <div />
        </Stage>
      </SurfaceContext.Provider>
    );
    const { rerender } = await renderSettled(at(100), { wrapper: withIcons });
    invalidateRects.mockClear();
    rerender(at(140));
    expect(invalidateRects).toHaveBeenCalled();
  });

  it('watches its border box, so a padding change alone resizes the viewport it measures', async () => {
    const observed: { el: Element; options?: ResizeObserverOptions }[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(el: Element, options?: ResizeObserverOptions) {
          observed.push({ el, options });
        }
        unobserve() {}
        disconnect() {}
      },
    );
    try {
      const { container } = await renderSettled(
        <Stage
          size={{ width: 100, height: 100 }}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={() => {}}
        >
          <div />
        </Stage>,
        { wrapper: withIcons },
      );
      const host = container.querySelector('.lk-stage');
      expect(observed.find((o) => o.el === host)?.options).toEqual({ box: 'border-box' });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

const staged = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Staged',
  initialState: () => ({}),
  render: () => <div data-testid="art" />,
  stage: { size: { width: 240, height: 160 }, initialView: { zoom: 1, pan: { x: 0, y: 0 } } },
});

const plain = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Plain',
  initialState: () => ({}),
  render: () => <div data-testid="art" />,
});

describe('an instrument that declares a stage', () => {
  it('renders its DOM on the stage', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    expect(content(container)).toContainElement(screen.getByTestId('art'));
  });

  it('gets the zoom controls, and they move the stage', async () => {
    const { container } = await renderSettled(<Lab instruments={[staged]} />, {
      wrapper: withIcons,
    });
    const trialView = within(screen.getByRole('toolbar', { name: 'View' }));
    await act(async () => {
      fireEvent.click(trialView.getByRole('button', { name: 'Zoom in' }));
    });
    expect(zoomOf(content(container))).toBeCloseTo(1.25);
    await act(async () => {
      fireEvent.click(trialView.getByRole('button', { name: 'Actual size' }));
    });
    expect(zoomOf(content(container))).toBe(1);
  });

  it('zooms about the middle of the view, not the stage origin', async () => {
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 240,
      bottom: 160,
      width: 240,
      height: 160,
      toJSON: () => ({}),
    });
    try {
      const { container } = await renderSettled(<Lab instruments={[staged]} />, {
        wrapper: withIcons,
      });
      const trialView = within(screen.getByRole('toolbar', { name: 'View' }));
      await act(async () => {
        fireEvent.click(trialView.getByRole('button', { name: 'Zoom in' }));
      });
      const el = content(container);
      expect(zoomOf(el)).toBeCloseTo(1.25);
      // The screen middle (120, 80) still shows world (120, 80): pan = 120 - 120 * 1.25.
      expect(el.style.getPropertyValue('--lk-stage-x')).toBe('-30px');
      expect(el.style.getPropertyValue('--lk-stage-y')).toBe('-20px');
    } finally {
      rect.mockRestore();
    }
  });

  it('is what earns them: DOM content without one gets none', async () => {
    await renderSettled(<Lab instruments={[plain]} />, {
      wrapper: withIcons,
    });
    expect(screen.queryByRole('toolbar', { name: 'View' })).toBeNull();
  });

  it('draws its overlay on the stage, outside the camera', async () => {
    const overlaid = defineInstrument<{ n: number }, Record<string, never>>({
      name: 'Overlaid',
      initialState: () => ({ n: 7 }),
      render: () => <div data-testid="art" />,
      stage: {
        size: { width: 240, height: 160 },
        overlay: ({ state }) => <div data-testid="legend">{state.n}</div>,
      },
    });
    const { container } = await renderSettled(<Lab instruments={[overlaid]} />, {
      wrapper: withIcons,
    });
    const legend = screen.getByTestId('legend');
    expect(legend).toHaveTextContent('7');
    expect(container.querySelector('.lk-stage')).toContainElement(legend);
    expect(content(container)).not.toContainElement(legend);
  });
});

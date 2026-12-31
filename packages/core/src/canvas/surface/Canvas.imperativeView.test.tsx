/**
 * The view has an imperative path: `setView` moves the camera and repaints
 * without a React render, `getView` reads the value the next paint will use,
 * and `subscribeView` feeds chrome that mirrors the camera.
 *
 * The GL recorder below is load-bearing — without a `getContext('webgl2')`
 * that answers like WebGL2, every paint bails early and every assertion about
 * painting passes vacuously.
 */

import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { Profiler, StrictMode } from 'react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { RenderLayer } from '../../core/layers/render';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
  };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
});

afterEach(() => { cleanup(); });

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const IDENTITY = { x: 0, y: 0, scale: { x: 1, y: 1 } };

// No `deps`, so the command cache can't serve it: one call per paint.
function probeLayer(draw: () => void): RenderLayer<unknown> {
  return {
    id: 'probe',
    label: 'Probe',
    space: 'screen',
    draw: () => {
      draw();
      return [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } }];
    },
  };
}

describe('imperative view', () => {
  it('setView updates getView and paints without a render', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const draw = vi.fn();
    let commits = 0;
    render(
      <Profiler id="canvas" onRender={() => { commits++; }}>
        <Canvas
          ref={apiRef}
          width={100}
          height={80}
          layers={{ probe: { layer: probeLayer(draw) } }}
          defaultView={IDENTITY}
        />
      </Profiler>,
    );
    await frame();
    expect(draw).toHaveBeenCalledTimes(1);
    const before = commits;

    const painted = vi.fn();
    apiRef.current!.subscribeFrame(painted);
    apiRef.current!.setView({ x: 40, y: 0, scale: { x: 2, y: 2 } });

    expect(apiRef.current!.getView()).toEqual({ x: 40, y: 0, scale: { x: 2, y: 2 } });
    await frame();
    await frame();
    expect(draw).toHaveBeenCalledTimes(2);
    expect(painted).toHaveBeenCalledTimes(1);
    expect(commits).toBe(before);
  });

  it('keeps setView, subscribeView and the repaint alive through a StrictMode remount', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const draw = vi.fn();
    render(
      <StrictMode>
        <Canvas
          ref={apiRef}
          width={100}
          height={80}
          layers={{ probe: { layer: probeLayer(draw) } }}
          defaultView={IDENTITY}
        />
      </StrictMode>,
    );
    await frame();
    expect(draw).toHaveBeenCalledTimes(1);

    const seen: number[] = [];
    apiRef.current!.subscribeView((v) => seen.push(v.x));
    apiRef.current!.setView({ x: 3, y: 0, scale: { x: 1, y: 1 } });

    expect(seen).toEqual([3]);
    expect(apiRef.current!.getView().x).toBe(3);
    await frame();
    await frame();
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('setView accepts an updater and notifies subscribeView', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(<Canvas ref={apiRef} width={100} height={80} layers={{}} defaultView={IDENTITY} />);
    await frame();

    const seen: number[] = [];
    const stop = apiRef.current!.subscribeView((v) => seen.push(v.x));
    apiRef.current!.setView((cur) => ({ ...cur, x: cur.x + 10 }));
    apiRef.current!.setView((cur) => ({ ...cur, x: cur.x + 10 }));
    stop();
    apiRef.current!.setView((cur) => ({ ...cur, x: cur.x + 10 }));

    expect(seen).toEqual([10, 20]);
    expect(apiRef.current!.getView().x).toBe(30);
  });

  it('keeps a view subscriber that throws, or subscribes another mid-pass, from changing who hears the write', async () => {
    const onViewChange = vi.fn();
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(<Canvas ref={apiRef} width={100} height={80} layers={{}} defaultView={IDENTITY} onViewChange={onViewChange} />);
    await frame();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const api = apiRef.current!;
    const late = vi.fn();
    const after = vi.fn();
    api.subscribeView(() => { api.subscribeView(late); throw new Error('boom'); });
    api.subscribeView(after);

    api.setView({ x: 5, y: 0, scale: { x: 1, y: 1 } });

    expect(after).toHaveBeenCalledTimes(1);
    expect(late).not.toHaveBeenCalled();
    expect(onViewChange).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('seeds the view from defaultView and clamps it, and imperative writes, to viewBounds', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        defaultView={{ x: -10, y: -20, scale: { x: 1, y: 1 } }}
        viewBounds={{ x: 0, y: 0, width: 200, height: 160 }}
      />,
    );
    await frame();
    expect(apiRef.current!.getView()).toEqual({ x: 0, y: 0, scale: { x: 1, y: 1 } });

    apiRef.current!.setView({ x: 50, y: 40, scale: { x: 1, y: 1 } });
    expect(apiRef.current!.getView()).toEqual({ x: 50, y: 40, scale: { x: 1, y: 1 } });
    apiRef.current!.setView({ x: -500, y: -500, scale: { x: 1, y: 1 } });
    // Panning past the bounds is clamped on the way in, not stored raw.
    expect(apiRef.current!.getView()).toEqual({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  });

  it('paints a resize with the view already held inside viewBounds', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const seen: number[] = [];
    const layer = probeLayer(() => { if (apiRef.current) seen.push(apiRef.current.getView().x); });
    const props = {
      ref: apiRef, height: 80, layers: { probe: { layer } },
      defaultView: { x: 100, y: 0, scale: { x: 1, y: 1 } },
      viewBounds: { x: 0, y: 0, width: 200, height: 80 },
    };
    const { rerender } = render(<Canvas {...props} width={100} />);
    await frame();
    expect(apiRef.current!.getView().x).toBe(100);

    seen.length = 0;
    rerender(<Canvas {...props} width={150} />);
    await frame();
    await frame();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((x) => x === 50)).toBe(true);
  });

  it('paints new viewBounds at the same size with the view already held inside them', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const seen: number[] = [];
    const layer = probeLayer(() => { if (apiRef.current) seen.push(apiRef.current.getView().x); });
    const props = { ref: apiRef, width: 100, height: 80, layers: { probe: { layer } }, defaultView: { x: 100, y: 0, scale: { x: 1, y: 1 } } };
    const { rerender } = render(<Canvas {...props} viewBounds={{ x: 0, y: 0, width: 400, height: 80 }} />);
    await frame();
    expect(apiRef.current!.getView().x).toBe(100);

    seen.length = 0;
    rerender(<Canvas {...props} viewBounds={{ x: 0, y: 0, width: 150, height: 80 }} />);
    await frame();
    await frame();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((x) => x === 50)).toBe(true);
  });

  it('fires onViewChange for every imperative write', async () => {
    const onViewChange = vi.fn();
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        defaultView={IDENTITY}
        onViewChange={onViewChange}
      />,
    );
    await frame();
    apiRef.current!.setView({ x: 5, y: 5, scale: { x: 1, y: 1 } });
    expect(onViewChange).toHaveBeenCalledWith({ x: 5, y: 5, scale: { x: 1, y: 1 } });
  });

  it('refuses setView while controlled, and says why', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onViewChange = vi.fn();
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        view={IDENTITY}
        onViewChange={onViewChange}
      />,
    );
    await frame();

    apiRef.current!.setView({ x: 99, y: 0, scale: { x: 1, y: 1 } });

    expect(apiRef.current!.getView()).toEqual(IDENTITY);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('controlled'));
    // A refused write still reaches the owner of the prop, or the consumer
    // has no way to honor it.
    expect(onViewChange).toHaveBeenCalledWith({ x: 99, y: 0, scale: { x: 1, y: 1 } });
    warn.mockRestore();
  });

  it('drops view subscribers on unmount', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const { unmount } = render(
      <Canvas ref={apiRef} width={100} height={80} layers={{}} defaultView={IDENTITY} />,
    );
    await frame();
    const seen = vi.fn();
    // The handle outlives the component, so an unmount is the only thing that
    // can release a subscriber whose owner never unsubscribed.
    const api = apiRef.current!;
    api.subscribeView(seen);
    unmount();
    api.setView({ x: 1, y: 0, scale: { x: 1, y: 1 } });

    expect(seen).not.toHaveBeenCalled();
  });

  it('warns once per mount, not once per controlled write', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        view={IDENTITY}
        onViewChange={vi.fn()}
      />,
    );
    await frame();

    // A pinch drives this at frame rate; a warning per call would bury the
    // console under a message about a write `onViewChange` is honoring.
    for (let i = 0; i < 5; i++) {
      apiRef.current!.setView({ x: i, y: 0, scale: { x: 1, y: 1 } });
    }

    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('says the write was forwarded when controlled with an onViewChange', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        view={IDENTITY}
        onViewChange={vi.fn()}
      />,
    );
    await frame();
    apiRef.current!.setView({ x: 4, y: 0, scale: { x: 1, y: 1 } });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('forwarded to `onViewChange`'));
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('ignored'));
    warn.mockRestore();
  });

  it('says the write was ignored when controlled with nowhere to forward it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(<Canvas ref={apiRef} width={100} height={80} layers={{}} view={IDENTITY} />);
    await frame();
    apiRef.current!.setView({ x: 4, y: 0, scale: { x: 1, y: 1 } });

    expect(apiRef.current!.getView()).toEqual(IDENTITY);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ignored'));
    warn.mockRestore();
  });

  it('tracks the view prop while controlled', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const { rerender } = render(
      <Canvas ref={apiRef} width={100} height={80} layers={{}} view={IDENTITY} />,
    );
    await frame();
    rerender(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        view={{ x: 7, y: 8, scale: { x: 1, y: 1 } }}
      />,
    );
    expect(apiRef.current!.getView()).toEqual({ x: 7, y: 8, scale: { x: 1, y: 1 } });
  });

  it('tells view subscribers when the controlled prop changes, and only then', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const moved = { x: 7, y: 8, scale: { x: 1, y: 1 } };
    const { rerender } = render(
      <Canvas ref={apiRef} width={100} height={80} layers={{}} view={IDENTITY} />,
    );
    const heard = vi.fn();
    apiRef.current!.subscribeView(heard);

    rerender(<Canvas ref={apiRef} width={100} height={80} layers={{}} view={{ ...IDENTITY }} />);
    expect(heard).not.toHaveBeenCalled();

    rerender(<Canvas ref={apiRef} width={100} height={80} layers={{}} view={moved} />);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard).toHaveBeenCalledWith(moved);
  });

  it('repaints with the prop view a controlled consumer hands down', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const draw = vi.fn();
    const layers = { probe: { layer: probeLayer(draw) } };
    const { rerender } = render(
      <Canvas ref={apiRef} width={100} height={80} layers={layers} view={IDENTITY} />,
    );
    await frame();
    expect(draw).toHaveBeenCalledTimes(1);

    rerender(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={layers}
        view={{ x: 12, y: 0, scale: { x: 1, y: 1 } }}
      />,
    );
    await frame();
    await frame();
    expect(draw).toHaveBeenCalledTimes(2);
  });
});

describe('painted content version', () => {
  it('reports the scene version the pixels were painted from', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    let version = 3;
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        defaultView={IDENTITY}
        contentVersion={() => version}
      />,
    );
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(3);

    // Nothing repainted, so the report cannot move: the pixels still show 3.
    version = 4;
    expect(apiRef.current!.getPaintedVersion()).toBe(3);

    apiRef.current!.requestRedraw();
    await frame();
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(4);
  });

  it('does not advance the painted version when a paint bails', async () => {
    const proto = HTMLCanvasElement.prototype as unknown as {
      getContext: (...args: unknown[]) => unknown;
    };
    const withGL = proto.getContext;
    proto.getContext = () => null;

    const apiRef = { current: null as CanvasExtensionApi | null };
    const layers = {};
    try {
      render(
        <Canvas
          ref={apiRef}
          width={100}
          height={80}
          layers={layers}
          defaultView={IDENTITY}
          contentVersion={() => 7}
        />,
      );
      await frame();
      // No pixels landed. Reporting 7 here would tell chrome that defers on
      // this that the canvas already shows content it has never drawn.
      expect(apiRef.current!.getPaintedVersion()).toBe(0);
    } finally {
      proto.getContext = withGL;
    }

    apiRef.current!.requestRedraw();
    await frame();
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(7);
  });

  it('reports 1 once painted when nothing gives a contentVersion, so 0 still means nothing painted', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(<Canvas ref={apiRef} width={100} height={80} layers={{}} defaultView={IDENTITY} />);
    expect(apiRef.current!.getPaintedVersion()).toBe(0);
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(1);
  });

  it('reads the contentVersion the latest render passed', async () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    const layers = {};
    const { rerender } = render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={layers}
        defaultView={IDENTITY}
        contentVersion={() => 1}
      />,
    );
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(1);

    rerender(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={layers}
        defaultView={IDENTITY}
        contentVersion={() => 2}
      />,
    );
    apiRef.current!.requestRedraw();
    await frame();
    await frame();
    expect(apiRef.current!.getPaintedVersion()).toBe(2);
  });
});

describe('view zoom invariant', () => {
  const finitePositive = (n: number) => Number.isFinite(n) && n > 0;

  it('setView with a zero scale lands a positive finite one, for getView and subscribers alike', () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(<Canvas ref={apiRef} width={100} height={80} layers={{}} defaultView={IDENTITY} />);
    const seen: Array<{ x: number; y: number }> = [];
    apiRef.current!.subscribeView((v) => { seen.push(v.scale); });
    apiRef.current!.setView({ x: 0, y: 0, scale: { x: 0, y: 0 } });
    const { scale } = apiRef.current!.getView();
    expect(finitePositive(scale.x) && finitePositive(scale.y)).toBe(true);
    expect(seen.every((s) => finitePositive(s.x) && finitePositive(s.y))).toBe(true);
  });

  it('a controlled view prop with a NaN scale reads back positive and finite', () => {
    const apiRef = { current: null as CanvasExtensionApi | null };
    render(
      <Canvas
        ref={apiRef}
        width={100}
        height={80}
        layers={{}}
        view={{ x: 0, y: 0, scale: { x: Number.NaN, y: 1 } }}
        onViewChange={() => {}}
      />,
    );
    expect(finitePositive(apiRef.current!.getView().scale.x)).toBe(true);
  });
});

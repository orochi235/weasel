/**
 * Tests for `<SceneViewCanvas>` — step 2 of the detached-minimap spec.
 *
 * We mock `WeaselRenderer` (same shape as `sceneViewRender.test.ts`) so the
 * component can run in jsdom without a real WebGL2 context. The test seam
 * `__getCachedRendererForTest` lets us assert that `renderSceneToCanvas`
 * dispatched into the renderer on each commit. We also spy on `drawOne`
 * directly to confirm scene + view propagation.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { createScene } from 'core/scene/scene';
import type { Node, Scene } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { SceneViewCanvas } from './SceneViewCanvas';
import { registerPaintKind, getPaintKind } from '@weasel-js/paint-kinds';

// ---------------------------------------------------------------------------
// Mock WeaselRenderer
// ---------------------------------------------------------------------------

const renderMock = vi.fn<(commands: DrawCommand[]) => void>();
const resizeMock = vi.fn<(dims: { width: number; height: number; dpr: number }) => void>();
const ctorSpy = vi.fn<(opts: unknown) => void>();

vi.mock('@weasel-js/renderer', async (importOriginal) => {
  return {
    ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
    WeaselRenderer: class {
      dpr: number;
      constructor(opts: { dpr: number }) { ctorSpy(opts); this.dpr = opts.dpr; }
      withImageReads<T>(paint: () => T): T { return paint(); }
      render(commands: DrawCommand[]): void { renderMock(commands); }
      lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
      resize(dims: { width: number; height: number; dpr: number }): void { resizeMock(dims); this.dpr = dims.dpr; }
      dispose(): void {}
    },
  };
});

// jsdom's HTMLCanvasElement.getContext returns null by default; the helper
// bails when GL isn't present. Stub it so the renderer pipeline actually fires.
beforeEach(() => {
  renderMock.mockClear();
  resizeMock.mockClear();
  ctorSpy.mockClear();
  // Pin DPR so width/height assertions are deterministic.
  Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true, writable: true });
  // Stub WebGL2 on every canvas the JSX creates.
  const fakeGl = { enable: () => {} } as unknown as WebGL2RenderingContext;
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    return kind === 'webgl2' ? fakeGl : null;
  }) as HTMLCanvasElement['getContext'];
});

// ---------------------------------------------------------------------------
// Types + helpers
// ---------------------------------------------------------------------------

type D = { color: string };
type L = 'main';
type P = { x: number; y: number; width: number; height: number };

function makeScene(): Scene<D, L, P> {
  const s = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  s.batch('seed', () => {
    s.add({ kind: 'mark', data: { color: '#f00' }, layer: 'main', pose: { x: 10, y: 20, width: 30, height: 40 } });
    s.add({ kind: 'mark', data: { color: '#0f0' }, layer: 'main', pose: { x: 50, y: 60, width: 70, height: 80 } });
  });
  return s;
}

const drawOne = (node: Node<D, L, P>, pose: P, _view: View): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
  fill: { paint: { kind: 'solid', color: node.data.color } },
}];

const identityView: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/** Resolves after the next animation frame — where the frame loop's paint
 *  lands. Only the mount paint is synchronous. */
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('<SceneViewCanvas>', () => {
  it('dispatches the scene + drawOne output to the renderer on mount', () => {
    const scene = makeScene();
    const spy = vi.fn(drawOne);

    render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={spy}
      />,
    );

    expect(spy).toHaveBeenCalledTimes(2);
    expect(renderMock).toHaveBeenCalledTimes(1);
    const root = renderMock.mock.calls[0][0][0] as GroupDrawCommand;
    expect(root.kind).toBe('group');
    // View group holds one group per scene layer; that layer holds the nodes.
    expect(root.children).toHaveLength(1);
    expect((root.children[0] as GroupDrawCommand).children).toHaveLength(2);
  });

  it('paints with the kit painters, as <SceneCanvas> does, when given no drawOne', () => {
    const scene = createScene<{ fill: { paint: { kind: 'solid'; color: string } } }, L, P>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', data: { fill: { paint: { kind: 'solid', color: '#f00' } } }, layer: 'main', pose: { x: 10, y: 20, width: 30, height: 40 } });

    render(<SceneViewCanvas scene={scene} view={identityView} width={100} height={80} />);

    const layer = (renderMock.mock.calls[0][0][0] as GroupDrawCommand).children[0] as GroupDrawCommand;
    expect(JSON.stringify(layer.children)).toContain('"color":"#f00"');
  });

  it('re-renders when the scene is mutated', async () => {
    const scene = makeScene();

    render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
      />,
    );

    const initialCalls = renderMock.mock.calls.length;

    await act(async () => {
      scene.batch('add-one', () => {
        scene.add({
          kind: 'mark',
          data: { color: '#00f' },
          layer: 'main',
          pose: { x: 1, y: 1, width: 2, height: 2 },
        });
      });
      await frame();
    });

    expect(renderMock.mock.calls.length).toBeGreaterThan(initialCalls);
    const lastDispatch = renderMock.mock.calls[renderMock.mock.calls.length - 1][0];
    const root = lastDispatch[0] as GroupDrawCommand;
    expect((root.children[0] as GroupDrawCommand).children).toHaveLength(3);
  });

  it('re-renders when the view prop changes', async () => {
    const scene = makeScene();
    const { rerender } = render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
      />,
    );

    const before = renderMock.mock.calls.length;
    const nextView: View = { x: 100, y: 50, scale: { x: 2, y: 2 } };

    rerender(
      <SceneViewCanvas
        scene={scene}
        view={nextView}
        width={100}
        height={80}
        drawOne={drawOne}
      />,
    );
    await act(async () => { await frame(); });

    expect(renderMock.mock.calls.length).toBeGreaterThan(before);
  });

  it('re-renders when extraCommands changes', async () => {
    const scene = makeScene();
    const extraA: DrawCommand[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 },
      fill: { paint: { kind: 'solid', color: '#aaa' } },
    }];
    const extraB: DrawCommand[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 5, y: 5, width: 2, height: 2 },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 1 },
    }];

    const { rerender } = render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
        extraCommands={extraA}
      />,
    );

    const before = renderMock.mock.calls.length;
    const lastBefore = renderMock.mock.calls[before - 1][0][0] as GroupDrawCommand;
    expect(lastBefore.children[lastBefore.children.length - 1]).toBe(extraA[0]);

    rerender(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
        extraCommands={extraB}
      />,
    );
    await act(async () => { await frame(); });

    expect(renderMock.mock.calls.length).toBeGreaterThan(before);
    const lastAfter = renderMock.mock.calls[renderMock.mock.calls.length - 1][0][0] as GroupDrawCommand;
    expect(lastAfter.children[lastAfter.children.length - 1]).toBe(extraB[0]);
  });

  it('lays the <canvas> out at its size and sizes the drawing buffer through the renderer', () => {
    const scene = makeScene();
    const ref = createRef<HTMLCanvasElement>();

    render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={123}
        height={77}
        drawOne={drawOne}
        canvasRef={ref}
      />,
    );

    expect(ref.current).toBeInstanceOf(HTMLCanvasElement);
    expect(ref.current!.style.getPropertyValue('--wzl-surface-width')).toBe('123px');
    expect(ref.current!.style.getPropertyValue('--wzl-surface-height')).toBe('77px');
    expect(ctorSpy).toHaveBeenCalledOnce();
    expect(ctorSpy).toHaveBeenCalledWith(expect.objectContaining({ width: 123, height: 77, dpr: 1 }));
  });

  it('forwards canvasRef to the underlying <canvas> (object ref)', () => {
    const scene = makeScene();
    const ref = createRef<HTMLCanvasElement>();

    const { container } = render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
        canvasRef={ref}
      />,
    );

    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(ref.current).toBe(canvas);
  });

  it('forwards canvasRef to the underlying <canvas> (callback ref)', () => {
    const scene = makeScene();
    let captured: HTMLCanvasElement | null = null;

    const { container } = render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
        canvasRef={(el) => { captured = el; }}
      />,
    );

    const canvas = container.querySelector('canvas');
    expect(captured).toBe(canvas);
  });

  it('calls a stable callback canvasRef once, not again on every render', () => {
    const scene = makeScene();
    const ref = vi.fn<(el: HTMLCanvasElement | null) => void>();
    const props = { scene, view: identityView, height: 80, drawOne, canvasRef: ref };

    const { rerender } = render(<SceneViewCanvas {...props} width={100} />);
    rerender(<SceneViewCanvas {...props} width={101} />);
    rerender(<SceneViewCanvas {...props} width={102} />);

    expect(ref.mock.calls.map(([el]) => el?.tagName ?? null)).toEqual(['CANVAS']);
  });

  it('applies the consumer className to the canvas, with no inline width or height', () => {
    const scene = makeScene();
    const { container } = render(
      <SceneViewCanvas
        scene={scene}
        view={identityView}
        width={100}
        height={80}
        drawOne={drawOne}
        className="my-thumb"
      />,
    );
    const canvas = container.querySelector('canvas')!;
    expect(canvas.classList.contains('my-thumb')).toBe(true);
    expect([canvas.style.width, canvas.style.height]).toEqual(['', '']);
    expect(canvas.style.getPropertyValue('--wzl-surface-width')).toBe('100px');
    expect(canvas.style.getPropertyValue('--wzl-surface-height')).toBe('80px');
  });
});

/** The rect x-coordinates `drawOne` painted, in the most recent dispatch. */
function paintedXs(): number[] {
  const call = renderMock.mock.calls.at(-1);
  if (!call) return [];
  const out: number[] = [];
  const walk = (cmd: DrawCommand): void => {
    const c = cmd as { kind: string; path?: { x: number }; children?: DrawCommand[] };
    if (c.kind === 'path' && c.path) out.push(c.path.x);
    for (const child of c.children ?? []) walk(child);
  };
  for (const cmd of call[0]) walk(cmd);
  return out;
}

describe('<SceneViewCanvas> — pose overrides', () => {
  it('repaints with the override pose when one is committed', async () => {
    const scene = makeScene();
    const first = scene.roots[0];

    render(
      <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} />,
    );
    expect(paintedXs()).toContain(10); // the document pose
    renderMock.mockClear();

    await act(async () => {
      scene.overrides.set(first, { pose: { x: 500, y: 20, width: 30, height: 40 } });
      scene.overrides.commit();
      await frame();
    });

    expect(renderMock).toHaveBeenCalled();
    expect(paintedXs()).toContain(500);
    expect(paintedXs()).not.toContain(10);
  });

  it('repaints without re-rendering the React component', async () => {
    const scene = makeScene();
    const first = scene.roots[0];
    let renders = 0;

    function Counted() {
      renders++;
      return (
        <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} />
      );
    }
    render(<Counted />);
    const before = renders;
    renderMock.mockClear();

    await act(async () => {
      scene.overrides.set(first, { pose: { x: 500, y: 20, width: 30, height: 40 } });
      scene.overrides.commit();
      await frame();
    });

    expect(renderMock).toHaveBeenCalled(); // pixels changed
    expect(renders).toBe(before);          // React did not
  });

  it('repaints when a redrawOn source notifies, for an alphaFor reading outside state', async () => {
    const scene = makeScene();
    let dim = 1;
    const listeners = new Set<() => void>();
    const source = { subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; } };
    const alphaFor = () => dim;
    render(
      <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} alphaFor={alphaFor} redrawOn={[source]} />,
    );
    renderMock.mockClear();
    await act(async () => {
      dim = 0.5;
      for (const fn of listeners) fn();
      await frame();
    });
    expect(renderMock).toHaveBeenCalled();
  });

  it('coalesces many commits in one frame into a single paint', async () => {
    const scene = makeScene();
    const first = scene.roots[0];
    const buffer = { x: 0, y: 20, width: 30, height: 40 };

    render(
      <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} />,
    );
    scene.overrides.set(first, { pose: buffer });
    renderMock.mockClear();

    await act(async () => {
      for (let i = 0; i < 10; i++) {
        buffer.x = i;
        scene.overrides.commit();
      }
      await frame();
    });

    expect(renderMock).toHaveBeenCalledTimes(1);
    expect(paintedXs()).toContain(9); // the last committed value
  });

  it('stops repainting once unmounted', async () => {
    const scene = makeScene();
    const first = scene.roots[0];

    const { unmount } = render(
      <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} />,
    );
    unmount();
    renderMock.mockClear();

    await act(async () => {
      scene.overrides.set(first, { pose: { x: 500, y: 20, width: 30, height: 40 } });
      scene.overrides.commit();
      await frame();
    });

    expect(renderMock).not.toHaveBeenCalled();
  });
});

describe('SceneViewCanvas — a render React abandons', () => {
  it('repaints with the committed props, not the abandoned ones', async () => {
    const scene = makeScene();
    const first = scene.roots[0]!;
    const drawA = vi.fn(drawOne);
    const drawB = vi.fn(drawOne);
    renderThenAbandon(drawA, drawB, (draw) => (
      <SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={draw} />
    ));
    drawA.mockClear();

    await act(async () => {
      scene.overrides.set(first, { pose: { x: 500, y: 20, width: 30, height: 40 } });
      scene.overrides.commit();
      await frame();
    });

    expect(drawB).not.toHaveBeenCalled();
    expect(drawA).toHaveBeenCalled();
  });
});

describe('<SceneViewCanvas> — late content', () => {
  it('repaints when a paint kind registers after the first frame', async () => {
    const scene = makeScene();
    render(<SceneViewCanvas scene={scene} view={identityView} width={100} height={100} drawOne={drawOne} />);
    await act(frame);
    const before = renderMock.mock.calls.length;
    const off = registerPaintKind({ ...getPaintKind('solid')!, id: 'scene-view-late' });
    off();
    await act(frame);
    expect(renderMock.mock.calls.length).toBeGreaterThan(before);
  });
});

describe('<SceneViewCanvas> scrolled out of view', () => {
  it('holds its repaint until the canvas is back on screen', async () => {
    // An observer reports only on what it was told to watch.
    const watching: Array<() => [IntersectionObserverCallback, Element] | null> = [];
    vi.stubGlobal('IntersectionObserver', class {
      private observed: Element | null = null;
      constructor(cb: IntersectionObserverCallback) { watching.push(() => (this.observed ? [cb, this.observed] : null)); }
      observe(el: Element): void { this.observed = el; }
      unobserve(): void { this.observed = null; }
      disconnect(): void { this.observed = null; }
    });
    const setIntersecting = (isIntersecting: boolean): void => {
      for (const get of watching) {
        const live = get();
        if (live) live[0]([{ isIntersecting, target: live[1] } as IntersectionObserverEntry], null as never);
      }
    };
    try {
      const scene = makeScene();
      render(<SceneViewCanvas scene={scene} view={identityView} width={100} height={80} drawOne={drawOne} />);
      await act(frame);
      const before = renderMock.mock.calls.length;

      await act(async () => {
        setIntersecting(false);
        scene.add({ kind: 'mark', data: { color: '#00f' }, layer: 'main', pose: { x: 1, y: 1, width: 2, height: 2 } });
      });
      await act(frame);
      expect(renderMock.mock.calls.length).toBe(before);

      act(() => setIntersecting(true));
      await act(frame);
      expect(renderMock.mock.calls.length).toBe(before + 1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/**
 * Tests for `useDispatcherOverlayLayer` — the dispatcher-side
 * chrome surface. When a dispatcher's in-flight `OngoingHandle` exposes
 * `overlay()` returning `{ kind: 'marquee', ... }` or `{ kind: 'lasso', ... }`,
 * the layer paints the matching shape. Removing the handle removes the paint.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { View } from 'core/viewport/view';
import type {
  DrawCommand,
  ImageDrawCommand,
  PathDrawCommand,
} from '@weasel-js/renderer';
import { polylineFromPoints, PATH_C, PATH_M, PATH_Z } from '@weasel-js/geom';
import { getImageBitmap } from '@weasel-js/renderer';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import type { Dispatcher } from '@weasel-js/routing';
import type { OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import { useDispatcherOverlayLayer } from './useDispatcherOverlayLayer';
import { createGestureSource } from './dispatcherGestureBounds';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 800, height: 600, dpr: 1 };

function makeDispatcher(handles: OngoingHandle[]): Dispatcher {
  const map = new Map<string, OngoingHandle>(handles.map((h, i) => [`gid-${i}`, h]));
  return {
    handleInput: () => 'unhandled',
    resolveOnly: () => null,
    resolveAll: () => [],
    explain: () => { throw new Error('explain is not stubbed'); },
    cancelAll: () => {},
    inFlightCursor: () => null,
    inFlight: () => map,
    subscribe: () => () => {},
    getVersion: () => 0,
    getActiveAction: () => ({ kind: null, id: null }),
    beginUiOngoing: () => null,
  };
}

/** The draw envelope a view hands its layers: its own in-flight overlays, and
 *  its chrome-caps predicate when the test is exercising one. */
function env(dispatcher: Dispatcher, isVisible?: (id: string) => boolean) {
  const source = createGestureSource(() => dispatcher);
  return {
    getGestureOverlays: () => source.overlays(),
    ...(isVisible ? { getIsVisible: () => isVisible } : {}),
  };
}

/** Pull all top-level path commands out of the layer's draw output. */
function collectPaths(cmds: DrawCommand[]): PathDrawCommand[] {
  const out: PathDrawCommand[] = [];
  for (const c of cmds) if (c.kind === 'path') out.push(c);
  return out;
}

describe('useDispatcherOverlayLayer', () => {
  it('emits a screen-space rect for a marquee overlay', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'marquee',
        start: { x: 10, y: 20 },
        current: { x: 110, y: 80 },
        shiftHeld: false,
      }),
    };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));

    const cmds = result.current.draw(env(dispatcher), VIEW, DIMS);
    const paths = collectPaths(cmds);
    expect(paths).toHaveLength(1);
    expect(paths[0].path).toEqual({ kind: 'rect', x: 10, y: 20, width: 100, height: 60 });
    // Stroke + fill present (chrome paint).
    expect(paths[0].fill).toBeDefined();
    expect(paths[0].stroke).toBeDefined();
    // Screen-space layer — declare it so the renderer doesn't apply the view transform.
    expect(result.current.space).toBe('screen');
  });

  it('emits a closed polygon path for a lasso overlay', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'lasso',
        vertices: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 10, y: 10 },
        ],
        current: { x: 10, y: 10 },
        shiftHeld: false,
      }),
    };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));

    const cmds = result.current.draw(env(dispatcher), VIEW, DIMS);
    const paths = collectPaths(cmds);
    expect(paths).toHaveLength(1);
    expect(paths[0].path.kind).toBe('polygon');
    // polygonFromPoints encodes M, L, L, ..., Z — 3 verts → 1 M, 2 L, 1 Z = 4 commands.
    const polygon = paths[0].path as Extract<typeof paths[0]['path'], { kind: 'polygon' }>;
    expect(polygon.commands.length).toBe(4);
  });

  it('skips degenerate lasso (<2 vertices) without emitting a path', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'lasso',
        vertices: [{ x: 0, y: 0 }],
        current: { x: 0, y: 0 },
        shiftHeld: false,
      }),
    };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));

    const cmds = result.current.draw(env(dispatcher), VIEW, DIMS);
    expect(collectPaths(cmds)).toHaveLength(0);
  });

  it('emits nothing when no handle exposes overlay()', () => {
    // Handle without overlay() — should not error, should not emit paths.
    const handle: OngoingHandle = { onMove: () => {} };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));

    expect(collectPaths(result.current.draw(env(dispatcher), VIEW, DIMS))).toHaveLength(0);
  });

  it('emits nothing once the in-flight handle is gone (commit/cancel)', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'marquee',
        start: { x: 0, y: 0 },
        current: { x: 50, y: 50 },
        shiftHeld: false,
      }),
    };
    // Before: one in-flight.
    const d1 = makeDispatcher([handle]);
    const { result: r1 } = renderHook(() => useDispatcherOverlayLayer({ dispatcher: d1 }));
    expect(collectPaths(r1.current.draw(env(d1), VIEW, DIMS))).toHaveLength(1);

    // After: empty in-flight map.
    const d2 = makeDispatcher([]);
    const { result: r2 } = renderHook(() => useDispatcherOverlayLayer({ dispatcher: d2 }));
    expect(collectPaths(r2.current.draw(env(d2), VIEW, DIMS))).toHaveLength(0);
  });

  it('scales marquee dimensions by view.scale', () => {
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'marquee',
        start: { x: 0, y: 0 },
        current: { x: 100, y: 100 },
        shiftHeld: false,
      }),
    };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
    const zoomedView: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };

    const paths = collectPaths(result.current.draw(env(dispatcher), zoomedView, DIMS));
    expect(paths[0].path).toEqual({ kind: 'rect', x: 0, y: 0, width: 200, height: 200 });
  });

  it('draws the pencil ghost as the open, unfilled curve it will store', () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 20, y: 5 },
      { x: 30, y: 30 },
      { x: 5, y: 40 },
    ];
    const handle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'insertPreview',
        shape: 'pencil',
        bounds: { x: 0, y: 0, width: 30, height: 40 },
        extras: { samples },
      }),
    };
    const dispatcher = makeDispatcher([handle]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));

    const paths = collectPaths(result.current.draw(env(dispatcher), VIEW, DIMS));
    expect(paths).toHaveLength(1);
    const path = paths[0].path as Extract<PathDrawCommand['path'], { kind: 'polygon' }>;
    expect(path.kind).toBe('polygon');
    expect([...path.commands]).toEqual([PATH_M, PATH_C, PATH_C]);
    expect([...path.commands]).not.toContain(PATH_Z);
    expect(paths[0].fill).toBeUndefined();
  });

  describe('image insert preview', () => {
    const fakeBitmap = (): ImageBitmap =>
      ({ width: 2, height: 2, close() {} } as unknown as ImageBitmap);
    const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

    const previewHandle = (extras: unknown): OngoingHandle => ({
      overlay: (): OngoingOverlay => ({
        kind: 'insertPreview',
        shape: 'image',
        bounds: { x: 10, y: 20, width: 100, height: 60 },
        extras,
      }),
    });

    const drawWith = (extras: unknown): DrawCommand[] => {
      const dispatcher = makeDispatcher([previewHandle(extras)]);
      const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
      return result.current.draw(env(dispatcher), VIEW, DIMS);
    };

    beforeEach(() => _resetImageCacheForTests());

    it('draws the decoded bitmap over the drag bounds', async () => {
      const bmp = fakeBitmap();
      __setImageLoaderForTests(async () => bmp);
      getImageBitmap('photo.png');
      await flush();

      const cmds = drawWith({ kind: 'image', src: 'photo.png' });
      const images = cmds.filter((c): c is ImageDrawCommand => c.kind === 'image');
      expect(images).toHaveLength(1);
      expect(images[0]).toMatchObject({ image: bmp, x: 10, y: 20, width: 100, height: 60 });
      // Translucent — it is a preview, not the committed node.
      expect(images[0].opacity).toBeLessThan(1);
    });

    it('outlines the bounds without filling over the bitmap', async () => {
      __setImageLoaderForTests(async () => fakeBitmap());
      getImageBitmap('photo.png');
      await flush();

      const paths = collectPaths(drawWith({ kind: 'image', src: 'photo.png' }));
      expect(paths).toHaveLength(1);
      expect(paths[0].path).toEqual({ kind: 'rect', x: 10, y: 20, width: 100, height: 60 });
      expect(paths[0].stroke).toBeDefined();
      expect(paths[0].fill).toBeUndefined();
    });

    it('falls back to the outline while the bitmap is still decoding', () => {
      __setImageLoaderForTests(() => new Promise<ImageBitmap>(() => {}));
      const cmds = drawWith({ kind: 'image', src: 'photo.png' });
      expect(cmds.filter((c) => c.kind === 'image')).toHaveLength(0);
      expect(collectPaths(cmds)).toHaveLength(1);
    });

    it('draws no bitmap when the tool asked for the outline preview', async () => {
      __setImageLoaderForTests(async () => fakeBitmap());
      getImageBitmap('photo.png');
      await flush();

      const cmds = drawWith({ kind: 'image', src: 'photo.png', preview: 'outline' });
      expect(cmds.filter((c) => c.kind === 'image')).toHaveLength(0);
      expect(collectPaths(cmds)).toHaveLength(1);
    });
  });

  describe('polyline overlay', () => {
    const CUT = [{ x: 0, y: 0 }, { x: 30, y: 0 }];
    const polylineHandle = (points: { x: number; y: number }[], role?: string): OngoingHandle => ({
      overlay: (): OngoingOverlay =>
        ({ kind: 'polyline', points, ...(role ? { role } : {}) }) as OngoingOverlay,
    });

    const drawRun = (
      points: { x: number; y: number }[],
      role?: string,
      style?: Parameters<typeof useDispatcherOverlayLayer>[0]['style'],
      view: View = VIEW,
    ): DrawCommand[] => {
      const dispatcher = makeDispatcher([polylineHandle(points, role)]);
      const { result } = renderHook(() =>
        useDispatcherOverlayLayer({ dispatcher, ...(style ? { style } : {}) }),
      );
      return result.current.draw(env(dispatcher), view, DIMS);
    };

    it('projects a cut to screen coords, like every other overlay', () => {
      const zoomed: View = { x: 5, y: 7, scale: { x: 2, y: 2 } };
      expect(drawRun(CUT, 'cut', undefined, zoomed)).toEqual([
        {
          kind: 'path',
          path: polylineFromPoints([{ x: -10, y: -14 }, { x: 50, y: -14 }]),
          stroke: { paint: { color: '#e23b3b' }, width: 1, dash: [6, 4] },
        },
      ]);
    });

    it('holds its stroke weight through a zoom', () => {
      const at = (scale: number): PathDrawCommand =>
        drawRun(CUT, 'cut', undefined, { x: 0, y: 0, scale: { x: scale, y: scale } })[0] as PathDrawCommand;
      // A world-space run would have the transform thicken it with the zoom.
      expect(at(4).stroke).toEqual(at(1).stroke);
      expect(at(4).path).not.toEqual(at(1).path);
    });

    it('paints a connector as a projected polyline', () => {
      const routed = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 20 }];
      expect(drawRun(routed, 'connector')).toEqual([
        {
          kind: 'path',
          path: polylineFromPoints(routed),
          stroke: { paint: { color: '#7ba7c7' }, width: 2, dash: [4, 4] },
        },
      ]);
    });

    it('falls back to the layer chrome stroke for a role it has no style for', () => {
      const paths = collectPaths(drawRun(CUT, 'tether'));
      expect(paths).toHaveLength(1);
      const path = paths[0];
      expect(path.stroke).toEqual({ paint: { color: '#a48bd4' }, width: 1, dash: [3, 3] });
      // Chrome, not content: an open run is never filled.
      expect(path.fill).toBeUndefined();
    });

    it('takes a per-role stroke from the layer style', () => {
      const path = collectPaths(
        drawRun(CUT, 'cut', { roles: { cut: { paint: { color: '#00ff00' }, width: 3 } } }),
      )[0];
      expect(path.stroke).toEqual({ paint: { color: '#00ff00' }, width: 3 });
    });

    it('falls back to the defaults for a style field or role passed as undefined', () => {
      const style = { stroke: undefined, lineWidth: undefined, dash: undefined, roles: { cut: undefined } };
      const [cut] = collectPaths(drawRun(CUT, 'cut', style as never));
      expect(cut!.stroke).toEqual({ paint: { color: '#e23b3b' }, width: 1, dash: [6, 4] });
      const [tether] = collectPaths(drawRun(CUT, 'tether', style as never));
      expect(tether!.stroke).toEqual({ paint: { color: '#a48bd4' }, width: 1, dash: [3, 3] });
    });

    it('drops a run under two points', () => {
      expect(drawRun([{ x: 1, y: 1 }], 'cut')).toEqual([]);
    });

    it('hides the run when action.polyline reports false', () => {
      const dispatcher = makeDispatcher([polylineHandle(CUT, 'cut')]);
      const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
      const deny = (id: string) => id !== 'action.polyline';
      expect(result.current.draw(env(dispatcher, deny), VIEW, DIMS)).toEqual([]);
      expect(
        collectPaths(result.current.draw(env(dispatcher, () => true), VIEW, DIMS)),
      ).toHaveLength(1);
    });
  });

  describe('chrome-caps visibility gate', () => {
    const allowing = (allow: Set<string>) => (id: string) => allow.has(id);
    const marqueeHandle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'marquee', start: { x: 0, y: 0 }, current: { x: 10, y: 10 }, shiftHeld: false,
      }),
    };
    const lassoHandle: OngoingHandle = {
      overlay: (): OngoingOverlay => ({
        kind: 'lasso',
        vertices: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }],
        current: { x: 10, y: 10 }, shiftHeld: false,
      }),
    };

    it('hides the marquee overlay when action.marquee reports false', () => {
      const dispatcher = makeDispatcher([marqueeHandle]);
      const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
      // nothing visible
      expect(collectPaths(result.current.draw(env(dispatcher, allowing(new Set())), VIEW, DIMS))).toHaveLength(0);
      const allowMarquee = allowing(new Set(['action.marquee']));
      expect(collectPaths(result.current.draw(env(dispatcher, allowMarquee), VIEW, DIMS))).toHaveLength(1);
    });

    it('hides the lasso overlay when action.lasso reports false', () => {
      const dispatcher = makeDispatcher([lassoHandle]);
      const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
      expect(collectPaths(result.current.draw(env(dispatcher, allowing(new Set())), VIEW, DIMS))).toHaveLength(0);
      const allowLasso = allowing(new Set(['action.lasso']));
      expect(collectPaths(result.current.draw(env(dispatcher, allowLasso), VIEW, DIMS))).toHaveLength(1);
    });

    it('absent getIsVisible → every overlay paints (legacy behavior)', () => {
      const dispatcher = makeDispatcher([marqueeHandle, lassoHandle]);
      const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
      expect(collectPaths(result.current.draw(env(dispatcher), VIEW, DIMS))).toHaveLength(2);
    });
  });
});

describe('useDispatcherOverlayLayer — a render React abandons', () => {
  it('paints with the committed style', () => {
    const dispatcher = makeDispatcher([{
      overlay: (): OngoingOverlay =>
        ({ kind: 'polyline', points: [{ x: 0, y: 0 }, { x: 30, y: 0 }] }) as OngoingOverlay,
    }]);
    let layer!: ReturnType<typeof useDispatcherOverlayLayer>;
    function Probe({ stroke }: { stroke: string }) {
      layer = useDispatcherOverlayLayer({ dispatcher, style: { stroke } });
      return null;
    }
    renderThenAbandon('#aaaaaa', '#bbbbbb', (stroke) => <Probe stroke={stroke} />);

    const path = collectPaths(layer.draw(env(dispatcher), VIEW, DIMS))[0]!;
    expect(path.stroke?.paint).toEqual({ color: '#aaaaaa' });
  });
});

describe('useDispatcherOverlayLayer — brush overlay', () => {
  it('projects the brush path to screen and keeps its radius in pixels', () => {
    const dispatcher = makeDispatcher([{
      overlay: (): OngoingOverlay => ({ kind: 'brush', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], radiusPx: 6 }),
    }]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
    const zoomed: View = { x: 0, y: 0, scale: { x: 3, y: 3 } };
    const [band, rim] = collectPaths(result.current.draw(env(dispatcher), zoomed, DIMS));
    expect(band.path).toEqual(polylineFromPoints([{ x: 0, y: 0 }, { x: 30, y: 0 }]));
    expect(band.stroke?.width).toBe(12);
    expect(rim.stroke?.width).toBe(1);
  });

  it('obeys its chrome-caps id', () => {
    const dispatcher = makeDispatcher([{
      overlay: (): OngoingOverlay => ({ kind: 'brush', points: [{ x: 0, y: 0 }], radiusPx: 6 }),
    }]);
    const { result } = renderHook(() => useDispatcherOverlayLayer({ dispatcher }));
    expect(collectPaths(result.current.draw(env(dispatcher, () => false), VIEW, DIMS))).toHaveLength(0);
  });
});

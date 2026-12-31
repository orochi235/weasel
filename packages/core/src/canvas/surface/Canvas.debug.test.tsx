/**
 * The debug overlay on `<Canvas>`: what the sink records of a frame, and that
 * the overlay layer lives as long as the mount does.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef, useEffect } from 'react';
import type { InvocationCtx, OngoingHandle, OngoingInvoker } from '@weasel-js/routing';
import { viewportDragPanAction } from 'interactions/actions/defaults/viewportDragPan';
import { CanvasView } from '../subviews/CanvasView';
import { useOptionalViewRegistry, ViewRegistryProvider, type ViewRegistry } from '../subviews/viewRegistry';
import { debugSinkFrom } from '../nodeDraw/drawEnvelope';
import { buildDebugOverlayCommands } from '../../debug/createDebugOverlayLayer';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { CanvasDebugSink } from '../../debug/types';
import type { RenderLayer } from 'core/layers/render';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

const recorder = createGLRecorder();
let contextAvailable = true;

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' && contextAvailable ? recorder.gl : null));
});

afterEach(() => { contextAvailable = true; vi.restoreAllMocks(); });

const waitForFrame = () => new Promise<void>(r => requestAnimationFrame(() => r()));

/** Every string anywhere inside a frame's draw commands. */
function stringsIn(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) stringsIn(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) stringsIn(v, out);
  return out;
}

const layer = (id: string): RenderLayer<unknown> => ({ id, label: id, draw: () => [] });

describe('<Canvas> debug overlay', () => {
  it('keeps its frame-rate window across a rebuild of the layer stack', async () => {
    const render_ = vi.spyOn(WeaselRenderer.prototype, 'render');
    const ref = createRef<CanvasExtensionApi>();
    render(<Canvas ref={ref} width={100} height={100} layers={{}} debug={{ fps: true }} />);
    for (let i = 0; i < 3; i++) {
      ref.current!.requestRedraw();
      await act(waitForFrame);
    }
    const fpsLine = (): string => {
      const commands = render_.mock.calls[render_.mock.calls.length - 1]![0];
      const strings = stringsIn(commands);
      const label = strings.indexOf('fps');
      return strings.slice(label, label + 12).join(' ');
    };
    expect(fpsLine()).toMatch(/\d/);

    await act(async () => { ref.current!.registerLayer(layer('late')); });
    await act(waitForFrame);
    expect(fpsLine()).toMatch(/\d/);
  });

  it('paints the overlay over an opaque registered screen-space layer, and the cursor over both', async () => {
    const render_ = vi.spyOn(WeaselRenderer.prototype, 'render');
    const ref = createRef<CanvasExtensionApi>();
    render(<Canvas ref={ref} width={100} height={100} layers={{}} debug={{ fps: true }} />);
    const cover: RenderLayer<unknown> = {
      id: 'cover', label: 'cover', space: 'screen',
      draw: () => [{
        kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 },
        fill: { paint: { kind: 'solid', color: '#123456' } },
      }],
    };
    await act(async () => { ref.current!.registerLayer(cover); });
    ref.current!.requestRedraw();
    await act(waitForFrame);
    const strings = stringsIn(render_.mock.calls[render_.mock.calls.length - 1]![0]);
    const cover_ = strings.indexOf('#123456');
    expect(cover_).toBeGreaterThanOrEqual(0);
    expect(strings.findIndex((s) => s.startsWith('fps'))).toBeGreaterThan(cover_);
  });

  it('holds debug input until a paint can bind the renderer', async () => {
    contextAvailable = false;
    const ref = createRef<CanvasExtensionApi>();
    const sinkRef = { current: null as CanvasDebugSink | null };
    render(<Canvas ref={ref} width={100} height={100} layers={{}} debug={{ fps: true, hitboxes: true }} debugSinkRef={sinkRef} />);
    const sink = sinkRef.current!;
    sink.recordHitbox('held', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    ref.current!.requestRedraw();
    await act(waitForFrame);
    expect(sink.snapshot().paints).toEqual([]);

    contextAvailable = true;
    ref.current!.requestRedraw();
    await act(waitForFrame);
    expect(sink.snapshot().paints!.length).toBeGreaterThan(0);
    expect(sink.snapshot().hitboxes.map(({ id }) => id)).toContain('held');
  });

  it('places root and nested view records through each camera and clip', async () => {
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const config = { bounds: true, viewport: true };
    const sinkRef = { current: null as CanvasDebugSink | null };
    const registryRef = { current: null as ViewRegistry | null };
    function CaptureRegistry() {
      const registry = useOptionalViewRegistry();
      useEffect(() => { registryRef.current = registry; }, [registry]);
      return null;
    }
    const probe: RenderLayer<unknown> = {
      id: 'probe', label: 'Probe',
      draw: (data) => {
        debugSinkFrom(data)?.recordBounds('same-node', { x: 10, y: 10, width: 10, height: 10 });
        return [];
      },
    };
    const ref = createRef<CanvasExtensionApi>();
    render(<ViewRegistryProvider>
      <CaptureRegistry />
      <Canvas ref={ref} width={500} height={240} layers={{ grid: { layer: probe } }} debug={config} debugSinkRef={sinkRef} />
      <CanvasView id="inset" bounds={{ x: 300, y: 40, width: 140, height: 120 }} shape="round"
        defaultView={{ ...view, scale: { x: 2, y: 2 } }} />
      <CanvasView id="nested" parent="inset" bounds={{ x: 30, y: 20, width: 60, height: 60 }} defaultView={view} />
    </ViewRegistryProvider>);
    await act(waitForFrame);
    await act(waitForFrame);

    const snapshot = sinkRef.current!.snapshot();
    expect(snapshot.bounds.map(({ id }) => id)).toEqual(['same-node']);
    expect(snapshot.views?.map(({ id, records }) => [id, records.bounds.map((record) => record.id)]))
      .toEqual([['inset', ['same-node']], ['nested', ['same-node']]]);
    const commands = buildDebugOverlayCommands(snapshot, config, view, { width: 500, height: 240 });
    expect(commands[0]).toMatchObject({ kind: 'path', path: { x: 10, y: 10, width: 10, height: 10 } });
    const inset = commands[1];
    const nested = commands[2];
    expect(inset).toMatchObject({ kind: 'group', clip: { width: 140, height: 120 } });
    expect(nested).toMatchObject({ kind: 'group', clip: { width: 60, height: 60 } });
    if (inset?.kind !== 'group' || nested?.kind !== 'group') throw new Error('Expected both inset groups');
    expect(Array.from(inset.transform!).slice(6, 8)).toEqual([300, 40]);
    expect(Array.from(nested.transform!).slice(6, 8)).toEqual([330, 60]);
    expect(inset.children[0]).toMatchObject({
      kind: 'group', clip: { kind: 'polygon' }, children: [{ kind: 'path', path: { x: 20, y: 20, width: 20, height: 20 } }],
    });
    expect(nested.children[0]).toMatchObject({
      kind: 'group', clip: { kind: 'polygon' }, children: [{ kind: 'path', path: { x: 10, y: 10, width: 10, height: 10 } }],
    });

    const deps = registryRef.current!.get('inset')!.target.deps?.();
    const start = { x: 15, y: 15 };
    const current = { x: 35, y: 15 };
    const press = { deps, world: start } as InvocationCtx;
    const drag = { ...press, world: current, drag: { start, current, delta: { x: 20, y: 0 } } };
    const gesture = (viewportDragPanAction.invoker as OngoingInvoker).start(press) as OngoingHandle;
    act(() => {
      gesture.onMove?.(drag);
      gesture.onEnd?.(drag, 'commit');
    });
    const panned = sinkRef.current!.snapshot();
    expect(panned.viewport).toBeNull();
    expect(panned.views?.[0]?.records.viewport).toMatchObject({ kind: 'pan', size: { width: 140, height: 120 } });
  });

  it('records each painted layer, bottom first, and not the overlay itself', async () => {
    const sinkRef = { current: null as CanvasDebugSink | null };
    render(
      <Canvas
        width={100}
        height={100}
        layers={{
          grid: { layer: layer('grid') },
          selectionOverlay: { layer: layer('selection-overlay') },
          mine: { layer: layer('mine') },
        }}
        debug={{ layers: true }}
        debugSinkRef={sinkRef}
      />,
    );
    await act(waitForFrame);
    await act(waitForFrame);
    const recorded = sinkRef.current!.snapshot().layers;
    expect(recorded.map((l) => l.id)).toEqual(['grid', 'selection-overlay', 'mine', 'painted-cursor']);
    expect(recorded.map((l) => l.index)).toEqual([0, 1, 2, 4]);
  });
});

/**
 * The debug overlay on `<Canvas>`: what the sink records of a frame, and that
 * the overlay layer lives as long as the mount does.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef } from 'react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import type { CanvasExtensionApi } from './canvasExtension';
import type { CanvasDebugSink } from '../debug/types';
import type { RenderLayer } from 'core/layers/render';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
});

afterEach(() => { vi.restoreAllMocks(); });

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
    const original = HTMLCanvasElement.prototype.getContext;
    let available = false;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, ...args) {
      return available ? Reflect.apply(original, this, args) : null;
    });
    const ref = createRef<CanvasExtensionApi>();
    const sinkRef = { current: null as CanvasDebugSink | null };
    render(<Canvas ref={ref} width={100} height={100} layers={{}} debug={{ fps: true, hitboxes: true }} debugSinkRef={sinkRef} />);
    const sink = sinkRef.current!;
    sink.recordHitbox('held', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    ref.current!.requestRedraw();
    await act(waitForFrame);
    expect(sink.snapshot().paints).toEqual([]);

    available = true;
    ref.current!.requestRedraw();
    await act(waitForFrame);
    expect(sink.snapshot().paints!.length).toBeGreaterThan(0);
    expect(sink.snapshot().hitboxes.map(({ id }) => id)).toContain('held');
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

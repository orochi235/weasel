/**
 * `<CanvasView>` mounted inside `<SceneCanvas>`: a second camera over a rect of
 * the same surface, with input routed to it.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { useEffect } from 'react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { SceneCanvas } from '@weasel-js/core';
import { CanvasView } from '@weasel-js/core';
import { createScene } from '@weasel-js/core/engine';
import type { View } from '@weasel-js/core';
import type { ViewApi } from '@weasel-js/core/engine';
import type { RenderLayer } from '@weasel-js/core';
import { ViewRegistryProviderForTests as ViewRegistryProvider, useOptionalViewRegistryForTests as useOptionalViewRegistry, type ViewRegistryForTests as ViewRegistry } from '@weasel-js/core/test-seams';
import type { SelectionApi } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import type { Bounds } from '@weasel-js/core';
import { createSelectionOverlayLayer } from '../../chrome/overlay';
import { ViewInputsProviderForTests as ViewInputsProvider } from '@weasel-js/core/test-seams';
import { AUTO_POSE_DESCRIPTOR } from '@weasel-js/core/engine';
import { DeviceProfileProvider } from '@weasel-js/core';
import type { DeviceProfile } from '@weasel-js/core';
import { drawPreset } from '../../presets/composites';
import { SELECTION_CHROME } from '../../chrome/selectionChrome';

type D = { kind: 'rect' };
type L = 'main';
type P = { x: number; y: number; width: number; height: number };

/** The panel occupies x ∈ [100, 200) of a 300×200 canvas at the client origin. */
const PANEL = { x: 100, y: 0, width: 100, height: 100 };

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

function mount(opts: {
  onViewChange?: (v: View) => void;
  onPanelViewChange?: (v: View) => void;
} = {}) {
  const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  const r = render(
    <SceneCanvas features={[drawPreset]}
      scene={scene}
      layers={{}}
      width={300}
      height={200}
      {...(opts.onViewChange ? { onViewChange: opts.onViewChange } : {})}
    >
      <CanvasView
        id="panel"
        bounds={PANEL}
        {...(opts.onPanelViewChange ? { onViewChange: opts.onPanelViewChange } : {})}
      />
    </SceneCanvas>,
  );
  return { canvas: r.container.querySelector('canvas')!, ...r };
}

/** Plain wheel pans whichever view the cursor is over — an ambient binding,
 *  so no tool has to be active for it to win. */
function wheelAt(el: Element, clientX: number) {
  act(() => {
    el.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, clientX, clientY: 10, deltaX: 0, deltaY: 20,
    }));
  });
}

/** A selection holding `ids` that ignores writes: the surface's, as a view reads it. */
function fixedSelection(ids: readonly NodeId[]): SelectionApi {
  return {
    current: ids,
    get: () => [...ids],
    set: () => {}, add: () => {}, remove: () => {}, toggle: () => {}, clear: () => {},
    contains: (id: NodeId) => ids.includes(id),
    intentOf: () => 'replace' as const,
    applyClick: () => {},
    adapterMethods: { getSelection: () => [...ids], setSelection: () => {} },
  } as unknown as SelectionApi;
}

/** The view inputs a surface whose session has `ids` selected hands its views. */
const inputsSelecting = (ids: readonly NodeId[], extra: object = {}) => ({
  adapter: undefined,
  geometry: AUTO_POSE_DESCRIPTOR as never,
  boundsOf: undefined,
  selectionChrome: SELECTION_CHROME,
    selectionApi: fixedSelection(ids),
  ...extra,
});

/** One pointer event on the canvas, at `clientX` on the y = 10 line. */
function pointer(el: Element, type: string, pointerId: number, clientX: number, pointerType = 'mouse') {
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId, pointerType, clientX, clientY: 10,
  }));
}

describe('<CanvasView>', () => {
  it('pans its own camera for input inside its rect', () => {
    const outer = vi.fn();
    const panel = vi.fn();
    const { canvas } = mount({ onViewChange: outer, onPanelViewChange: panel });

    wheelAt(canvas, 150);

    expect(panel.mock.calls.at(-1)?.[0]).toMatchObject({ y: 20 });
    expect(outer).not.toHaveBeenCalled();
  });

  it('leaves input outside its rect on the canvas camera', () => {
    const outer = vi.fn();
    const panel = vi.fn();
    const { canvas } = mount({ onViewChange: outer, onPanelViewChange: panel });

    wheelAt(canvas, 50);

    expect(outer.mock.calls.at(-1)?.[0]).toMatchObject({ y: 20 });
    expect(panel).not.toHaveBeenCalled();
  });

  it('zooms its own camera for a pinch inside its rect', () => {
    const outer = vi.fn();
    const panel = vi.fn();
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const { container } = render(
      <SceneCanvas features={[drawPreset]}
        scene={scene}
        layers={{}}
        width={300}
        height={200}
        viewport={{ touchZoom: true }}
        onViewChange={outer}
        views={[{ id: 'panel', bounds: PANEL, onViewChange: panel }]}
      />,
    );
    const canvas = container.querySelector('canvas')!;

    // Two fingers straddling client x = 150, then spread from 20px to 30px.
    act(() => {
      pointer(canvas, 'pointerdown', 1, 140, 'touch');
      pointer(canvas, 'pointerdown', 2, 160, 'touch');
      pointer(canvas, 'pointermove', 2, 170, 'touch');
    });

    // About the centroid in the panel's own space, x = 50 then 55: zoom about 50, pan by 5 screen px.
    const next = panel.mock.calls.at(-1)?.[0] as View;
    expect(next.scale).toEqual({ x: 1.5, y: 1.5 });
    expect(next.x).toBeCloseTo(50 - 50 / 1.5 - 5 / 1.5);
    expect(outer).not.toHaveBeenCalled();
  });

  it('stops routing to a view that unmounts', () => {
    const outer = vi.fn();
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const { container, rerender } = render(
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200} onViewChange={outer}>
        <CanvasView id="panel" bounds={PANEL} />
      </SceneCanvas>,
    );
    rerender(
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200} onViewChange={outer} />,
    );

    wheelAt(container.querySelector('canvas')!, 150);

    expect(outer).toHaveBeenCalled();
  });

  it('cancels a drag in flight over a view that unmounts', () => {
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const started = vi.fn();
    const ended = vi.fn();
    const actions = {
      areaSelect: {
        id: 'areaSelect',
        label: 'Area Select',
        defaultBinding: { kind: 'drag' as const },
        enabled: () => true as const,
        invoker: {
          timing: 'ongoing' as const,
          start: () => {
            started();
            return { onEnd: (_ctx: unknown, reason: 'commit' | 'cancel') => ended(reason) };
          },
        },
      },
    };
    const { container, rerender } = render(
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200} actions={actions}>
        <CanvasView id="panel" bounds={PANEL} />
      </SceneCanvas>,
    );
    const canvas = container.querySelector('canvas')!;
    act(() => {
      pointer(canvas, 'pointerdown', 1, 120);
      pointer(canvas, 'pointermove', 1, 170);
    });
    expect(started).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();

    rerender(
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200} actions={actions} />,
    );

    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith('cancel');
  });

  it('keeps a drag in flight when the view re-renders with new props', () => {
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const ended = vi.fn();
    const actions = {
      areaSelect: {
        id: 'areaSelect',
        label: 'Area Select',
        defaultBinding: { kind: 'drag' as const },
        enabled: () => true as const,
        invoker: {
          timing: 'ongoing' as const,
          start: () => ({ onEnd: (_ctx: unknown, reason: 'commit' | 'cancel') => ended(reason) }),
        },
      },
    };
    const ui = (order: number) => (
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200} actions={actions}>
        <CanvasView id="panel" bounds={PANEL} order={order} />
      </SceneCanvas>
    );
    const { container, rerender } = render(ui(1));
    const canvas = container.querySelector('canvas')!;
    act(() => {
      pointer(canvas, 'pointerdown', 1, 120);
      pointer(canvas, 'pointermove', 1, 170);
    });
    rerender(ui(2));
    expect(ended).not.toHaveBeenCalled();
  });
});

/** Drives the registry directly: a fake surface, one view, and the viewport
 *  node that view contributed. */
function Harness({ layers, onReady }: {
  layers: readonly RenderLayer<unknown>[];
  onReady: (r: ViewRegistry) => void;
}) {
  const registry = useOptionalViewRegistry()!;
  useEffect(() => {
    registry.attachSurface({
      view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
      dims: () => ({ width: 300, height: 200 }),
      layers: () => layers,
      requestRedraw: () => {},
      pressIn: () => null, pressAt: () => null,
      claimsAbove: () => false, painted: () => registry.list().filter((reg) => reg.paint).map((reg) => reg.layer),
      clientToWorld: (x, y) => [x, y],
      chromeState: () => ({
        selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
        modifiers: { alt: false, shift: false, meta: false, ctrl: false },
      }),
    });
    onReady(registry);
  }, [registry, layers, onReady]);
  return null;
}

const OUTER: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 300, height: 200, dpr: 1 };

describe('<CanvasView> draw contribution', () => {
  it('paints the surface stack through its own camera, clipped to its rect', () => {
    const drawn: View[] = [];
    const source: RenderLayer<unknown> = {
      id: 'probe',
      label: 'probe',
      draw: (_data, view) => { drawn.push(view); return []; },
    };
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Harness layers={[source]} onReady={(r) => { registry = r; }} />
        <CanvasView id="panel" bounds={PANEL} defaultView={{ x: 5, y: 7, scale: { x: 2, y: 2 } }} />
      </ViewRegistryProvider>,
    );

    const reg = registry.list();
    expect(reg.map((r) => r.id)).toEqual(['panel']);
    const cmds = reg[0]!.layer.draw({}, OUTER, DIMS);

    expect(drawn).toEqual([{ x: 5, y: 7, scale: { x: 2, y: 2 } }]);
    expect(cmds[0]).toMatchObject({
      kind: 'group',
      clip: { kind: 'rect', x: 0, y: 0, width: PANEL.width, height: PANEL.height },
    });
  });

  it('builds a second camera write on the first when both land before a render', () => {
    let registry!: ViewRegistry;
    const onViewChange = vi.fn();
    render(
      <ViewRegistryProvider>
        <Harness layers={[]} onReady={(r) => { registry = r; }} />
        <CanvasView id="panel" bounds={PANEL} onViewChange={onViewChange} />
      </ViewRegistryProvider>,
    );
    const view: ViewApi = registry.list()[0]!.target.deps!().view!;
    const pan = (dx: number): void => { const v = view.get(); view.set({ ...v, x: v.x + dx }); };

    act(() => { pan(10); pan(5); });

    expect(view.get().x).toBe(15);
    expect(onViewChange).toHaveBeenLastCalledWith(expect.objectContaining({ x: 15 }));
  });

  it('narrows the stack when `layers` is given', () => {
    const seen: string[] = [];
    const layer = (id: string): RenderLayer<unknown> => ({
      id, label: id, draw: () => { seen.push(id); return []; },
    });
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Harness layers={[layer('a'), layer('b')]} onReady={(r) => { registry = r; }} />
        <CanvasView id="panel" bounds={PANEL} layers={(s) => s.filter((l) => l.id === 'b')} />
      </ViewRegistryProvider>,
    );

    registry.list()[0]!.layer.draw({}, OUTER, DIMS);
    expect(seen).toEqual(['b']);
  });

  it('hands its source layers its own chrome and the surface half unchanged', () => {
    let seen: Record<string, unknown> | undefined;
    const probe: RenderLayer<unknown> = {
      id: 'probe',
      label: 'probe',
      draw: (data) => { seen = data as Record<string, unknown>; return []; },
    };
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <ViewInputsProvider value={inputsSelecting(['mine' as NodeId])}>
          <Harness layers={[probe]} onReady={(r) => { registry = r; }} />
          <CanvasView id="panel" bounds={PANEL} />
        </ViewInputsProvider>
      </ViewRegistryProvider>,
    );

    const surfaceEnvelope = {
      getDebug: () => null,
      getChromeState: () => ({ selection: ['theirs'] }),
    };
    registry.list()[0]!.layer.draw(surfaceEnvelope, OUTER, DIMS);

    const chrome = (seen as { getChromeState(): { selection: readonly NodeId[] } }).getChromeState();
    expect(chrome.selection).toEqual(['mine']);
    expect((seen as { getDebug(): unknown }).getDebug()).toBe(null);
  });
});

describe('<CanvasView> chrome', () => {
  const POSES: Record<string, Bounds> = {
    a: { x: 0, y: 0, width: 10, height: 10 },
    b: { x: 40, y: 0, width: 10, height: 10 },
  };

  /** The `ChromeState` a surface puts on the draw envelope. */
  const surfaceEnvelope = (selection: readonly string[]) => ({
    getChromeState: () => ({
      selection: selection as readonly NodeId[],
      multiActive: false,
      boundsOf: (id: string) => POSES[id] ?? null,
      unionBounds: null,
      modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    }),
  });

  it('outlines its session\'s selection through its own chrome', () => {
    const overlay = createSelectionOverlayLayer<Bounds>({
      getPose: (id) => POSES[id] ?? null,
      handles: false,
      outline: { paint: { kind: 'solid', color: '#fff' }, width: 1, pad: 0 },
    });
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <ViewInputsProvider value={inputsSelecting(['b' as NodeId])}>
          <Harness layers={[overlay]} onReady={(r) => { registry = r; }} />
          <CanvasView id="panel" bounds={PANEL} />
        </ViewInputsProvider>
      </ViewRegistryProvider>,
    );

    const surfaceCmds = overlay.draw(surfaceEnvelope(['a']), OUTER, DIMS);
    const viewCmds = registry.list()[0]!.layer.draw(surfaceEnvelope(['a']), OUTER, DIMS);
    const inner = (viewCmds[0] as { children: unknown[] }).children;

    expect((surfaceCmds[0] as { path: { x: number } }).path.x).toBeCloseTo(POSES.a!.x, 5);
    expect((inner[0] as { path: { x: number } }).path.x).toBeCloseTo(POSES.b!.x, 5);
  });
});

describe('<CanvasView> hit-testing', () => {
  /** `b` sits at world x ∈ [40, 50), which the panel paints at client
   *  x ∈ [140, 150) — its camera is the identity and its rect starts at 100. */
  const POSES: Record<string, Bounds> = {
    a: { x: 0, y: 0, width: 10, height: 10 },
    b: { x: 40, y: 0, width: 10, height: 10 },
    // Big enough that the fine (8px) and coarse (14px) corner radii do not
    // overlap, so one point can distinguish them.
    // Over four coarse hit radii across, so its corners keep their whole hit square.
    c: { x: 20, y: 20, width: 80, height: 80 },
  };
  const inputsFor = (selected: readonly string[]) => ({
    adapter: undefined,
    geometry: AUTO_POSE_DESCRIPTOR,
    boundsOf: (id: string) => POSES[id] ?? null,
    pickBest: ({ x: wx, y: wy }: { x: number; y: number }) => {
      for (const [id, b] of Object.entries(POSES)) {
        if (wx >= b.x && wx < b.x + b.width && wy >= b.y && wy < b.y + b.height) return id;
      }
      return null;
    },
    selectionChrome: SELECTION_CHROME,
    selectionApi: fixedSelection(selected as readonly NodeId[]),
  });

  function panelTarget(selected: readonly string[], device?: Partial<DeviceProfile>) {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <ViewInputsProvider value={inputsFor(selected)}>
          <DeviceProfileProvider {...(device ? { value: device } : {})}>
            <Harness layers={[]} onReady={(r) => { registry = r; }} />
            <CanvasView id="panel" bounds={PANEL} />
          </DeviceProfileProvider>
        </ViewInputsProvider>
      </ViewRegistryProvider>,
    );
    return registry.list()[0]!.target;
  }

  // Both thunks take this view's own world point — the dispatcher converts
  // with the `clientToWorld` the same registration carries.
  it('grabs selection handles only in the frames that paint their overlay', () => {
    let registry!: ViewRegistry;
    function Probe() {
      registry = useOptionalViewRegistry()!;
      return null;
    }
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', pose: POSES.c!, data: { kind: 'rect' } });
    const ui = (rootOrder?: string[], panelOrder?: string[]) => (
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200}
        selection={{ initial: [id] }} layerOrder={rootOrder}>
        <Probe />
        <CanvasView id="panel" bounds={PANEL} defaultView={OUTER} layerOrder={panelOrder} />
      </SceneCanvas>
    );
    const { rerender } = render(ui());
    const corner = { x: POSES.c!.x, y: POSES.c!.y };
    const hit = () => registry.get('panel')!.target.affordanceAt!(corner);
    expect(registry.surface()!.paintsChrome!('selectionOverlay')).toBe(true);
    expect(hit()?.kind).toBe('handle:top-left');
    rerender(ui(['scene:main', 'panel'], ['scene:main']));
    expect(registry.surface()!.paintsChrome!('selectionOverlay')).toBe(false);
    expect(hit()).toBeNull();
  });

  it('answers a resize handle for what its session has selected', () => {
    const hit = panelTarget(['b']).affordanceAt!({ x: 40, y: 0 });
    expect(hit?.kind).toBe('handle:top-left');
  });

  it('answers nothing where its session selected nothing', () => {
    expect(panelTarget(['a']).affordanceAt!({ x: 40, y: 0 })).toBeNull();
  });

  it('classifies a body under the point in this view\'s coordinates', () => {
    expect(panelTarget(['b']).classifyTarget!({ x: 45, y: 5 }))
      .toMatchObject({ bodyTarget: 'selected-body' });
  });

  // World (31, 22) is 11.2px from c's top-left corner — outside the 8px fine
  // radius, inside the 14px coarse one.
  const NEAR_CORNER = { x: 31, y: 22 };

  it('misses a corner handle 11px away under a fine pointer', () => {
    expect(panelTarget(['c'], { coarsePointer: false }).affordanceAt!(NEAR_CORNER)).toBeNull();
  });

  it('widens the corner hit radius under a coarse pointer', () => {
    const hit = panelTarget(['c'], { coarsePointer: true }).affordanceAt!(NEAR_CORNER);
    expect(hit?.kind).toBe('handle:top-left');
  });
});

describe('<CanvasView> selection', () => {
  /** The registration a view contributed, driven without a real surface. */
  function registrationFor(node: React.ReactNode) {
    let registry!: ViewRegistry;
    render(
      <ViewRegistryProvider>
        <Harness layers={[]} onReady={(r) => { registry = r; }} />
        {node}
      </ViewRegistryProvider>,
    );
    return registry.list()[0]!;
  }

  it('acts on its surface\'s selection, overlaying none of its own', () => {
    const reg = registrationFor(<CanvasView id="panel" bounds={PANEL} />);

    expect(reg.target.deps!().selection).toBeUndefined();
  });
});

describe('<CanvasView> zoom invariant', () => {
  it('pans a camera that arrived with a zero scale without sending it to infinity', () => {
    const panel = vi.fn();
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const { container } = render(
      <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={300} height={200}>
        <CanvasView
          id="panel"
          bounds={PANEL}
          view={() => ({ x: 0, y: 0, scale: { x: 0, y: 0 } })}
          onViewChange={panel}
        />
      </SceneCanvas>,
    );
    wheelAt(container.querySelector('canvas')!, 150);
    const next = panel.mock.calls.at(-1)?.[0] as View;
    expect(Number.isFinite(next.y)).toBe(true);
    expect(next.scale.y > 0 && Number.isFinite(next.scale.y)).toBe(true);
  });
});

describe('<CanvasView> state a render abandons', () => {
  type Props = { view: View; selection: readonly NodeId[]; ruleCtx: object };
  const A: Props = { view: { x: 1, y: 2, scale: { x: 1, y: 1 } }, selection: ['a' as NodeId], ruleCtx: { from: 'a' } };
  const B: Props = { view: { x: 9, y: 9, scale: { x: 3, y: 3 } }, selection: ['b' as NodeId], ruleCtx: { from: 'b' } };

  const SELECTIONS = new Map([[A, fixedSelection(A.selection)], [B, fixedSelection(B.selection)]]);
  const inputsFor = (p: Props) => ({
    adapter: undefined,
    geometry: AUTO_POSE_DESCRIPTOR,
    boundsOf: () => null,
    selectionChrome: SELECTION_CHROME,
    selectionApi: SELECTIONS.get(p)!,
    chromeCaps: { ruleCtx: () => p.ruleCtx as never, isVisible: () => () => true },
  });
  const INPUTS = new Map([[A, inputsFor(A)], [B, inputsFor(B)]]);

  /** Mounts on `A`, then a transition to `B` that suspends: the render
   *  carrying `B` runs and is thrown away. */
  function abandonB() {
    const drawn: { view: View; data: unknown }[] = [];
    const probe: RenderLayer<unknown> = {
      id: 'probe', label: 'probe', draw: (data, view) => { drawn.push({ view, data }); return []; },
    };
    const layers = [probe];
    let registry!: ViewRegistry;
    const onReady = (r: ViewRegistry) => { registry = r; };
    renderThenAbandon(A, B, (p) => (
      <ViewRegistryProvider>
        <ViewInputsProvider value={INPUTS.get(p)!}>
          <Harness layers={layers} onReady={onReady} />
          <CanvasView id="panel" bounds={PANEL} view={p.view} />
        </ViewInputsProvider>
      </ViewRegistryProvider>
    ));
    const reg = registry.list()[0]!;
    reg.layer.draw({}, OUTER, DIMS);
    return { reg, drawn: drawn.at(-1)! };
  }

  it('paints through the committed camera', () => {
    expect(abandonB().drawn.view).toEqual(A.view);
  });

  it('paints the committed chrome', () => {
    const data = abandonB().drawn.data as { getChromeState(): { selection: readonly NodeId[] } };
    expect(data.getChromeState().selection).toEqual(A.selection);
  });

  it('routes against the committed surface inputs', () => {
    expect(abandonB().reg.target!.getRuleCtx!()).toBe(A.ruleCtx);
  });
});

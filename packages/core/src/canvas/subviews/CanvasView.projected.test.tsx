/**
 * What an action dispatched in a `<CanvasView>` asks of the surface through a camera answers through the view's:
 * the node under a point (`nodeAtPoint`), where a world point sits on screen (`worldToClient`), and the boxes a
 * snap measures its subject by. Each is checked with a view at another pan and zoom than the surface's.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import { CanvasView } from './CanvasView';
import { ViewInputsProvider } from './viewInputs';
import { ViewRegistryProvider, useOptionalViewRegistry, type ViewRegistry } from './viewRegistry';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { createScene } from 'core/scene/scene';
import { createSnapOutcomeStore } from 'domains/snap/outcomeStore';
import type { DrawnBoxes } from 'interactions/actions/targets/drawnBoxes';
import type { ColorAtDep, NodeAtPointDep, ViewApi } from 'interactions/actions/depTypes/depSchema';
import type { SnapDep } from 'interactions/actions/depTypes/snapDep';
import type { View } from 'core/viewport/view';
import type { LayerSampleArgs } from '../pixelReads/layerSample';
import { useSnapDepSource } from '../deps/snap';

const sample = vi.hoisted(() => vi.fn<(args: LayerSampleArgs) => string>(() => '#336699'));
vi.mock('../pixelReads/layerSample', () => ({ createLayerSampler: () => ({ sample, dispose: () => {} }) }));

const blue = { id: 'scene:blue', label: 'Blue', draw: () => [] };
const red = { id: 'scene:red', label: 'Red', draw: () => [] };

const LEFT = 10;
const TOP = 20;
/** The inset occupies x ∈ [100, 200) of the canvas, looking at world (1000, 0) at 2x. */
const INSET = { x: 100, y: 0, width: 100, height: 100 };
const INSET_VIEW: View = { x: 1000, y: 0, scale: { x: 2, y: 2 } };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
});

function mount(options: { brought?: { nodeAtPoint?: NodeAtPointDep; colorAt?: ColorAtDep } } = {}) {
  let registry!: ViewRegistry;
  const asked: unknown[] = [];
  const boxesFor: (ViewApi | undefined)[] = [];
  function Surface() {
    const r = useOptionalViewRegistry()!;
    const viewRef = useRef<View | null>({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    // The surface's own placement: identity camera, canvas drawn at double size from client (10, 20).
    useDepSource('worldToClient', () => (x: number, y: number) => ({ x: LEFT + 2 * x, y: TOP + 2 * y }));
    useSnapDepSource(viewRef, {
      scene: createScene({ systemLayers: [{ id: 'main' }] }) as never,
      boxes: (view) => { boxesFor.push(view); return ({}) as DrawnBoxes; }, sources: [], omit: ['rotation', 'path'],
    }, createSnapOutcomeStore());
    useEffect(() => {
      registry = r;
      return r.attachSurface({
        view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
        dims: () => ({ width: 300, height: 200 }),
        layers: () => [red, blue],
        requestRedraw: () => {},
        pressIn: () => null, pressAt: () => null,
        claimsAbove: () => false, painted: () => registry.list().filter((reg) => reg.paint).map((reg) => reg.layer),
        clientToWorld: (x, y) => [(x - LEFT) / 2, (y - TOP) / 2],
        chromeState: () => ({
          selection: [], multiActive: false, boundsOf: () => null, unionBounds: null,
          modifiers: { alt: false, shift: false, meta: false, ctrl: false },
        }),
      });
    }, [r]);
    return null;
  }
  const inputs = {
    sampling: { dpr: () => 2, sampleLayers: undefined, documentLayers: () => [red, blue] },
    adapter: undefined,
    geometry: AUTO_POSE_DESCRIPTOR as never,
    boundsOf: undefined,
    selectionApi: { current: [], get: () => [], set: () => {} } as never,
    // Only a pick made through the inset's camera, at 2x, reaches anything: `low` under `top`.
    pickEvery: (world: { x: number; y: number }, view?: { scale: { x: number }; viewId?: string } | null) => {
      asked.push({ world, view });
      return view?.viewId === 'inset' && view.scale.x === 2 ? ['low', 'top'] : [];
    },
  };
  render(
    <DepRegistryProvider>
      <ViewRegistryProvider>
        <ViewInputsProvider value={inputs as never}>
          <Surface />
          <CanvasView
            id="inset" bounds={INSET} defaultView={INSET_VIEW} layerVisibility={{ [red.id]: false }}
            {...(options.brought ? { deps: options.brought } : {})}
          />
        </ViewInputsProvider>
      </ViewRegistryProvider>
    </DepRegistryProvider>,
  );
  const view = () => registry.list().find((v) => v.id === 'inset')!.target.deps!();
  return { view, asked, boxesFor };
}

describe('deps an action reads in an inset view', () => {
  it('picks a drop target with the inset\'s camera and layer gate', () => {
    const t = mount();
    expect(t.view().nodeAtPoint!({ x: 1010, y: 10 })).toBe('top');
    expect(t.view().nodeAtPoint!({ x: 1010, y: 10 }, ['top' as never])).toBe('low');
    const { view } = t.asked.at(-1) as { view: { layerIsPainted?: (l: string) => boolean } };
    expect(view.layerIsPainted).toBeTypeOf('function');
  });

  it('lets a nodeAtPoint the view brings, a 3D host\'s projection, win', () => {
    const own: NodeAtPointDep = () => 'projected' as never;
    expect(mount({ brought: { nodeAtPoint: own } }).view().nodeAtPoint).toBe(own);
  });

  it('samples a view-local pixel using the inset camera and its visible document layers', () => {
    const t = mount();
    expect(t.view().colorAt!({ x: 50, y: 50 })).toBe('#336699');
    expect(sample).toHaveBeenLastCalledWith(expect.objectContaining({
      layers: [blue],
      view: INSET_VIEW,
      dims: { width: INSET.width, height: INSET.height, dpr: 2 },
      point: { x: 50, y: 50 },
    }));
    const own = () => '#ff0000';
    expect(mount({ brought: { colorAt: own } }).view().colorAt).toBe(own);
  });

  it('places a world point of the inset on screen as the inverse of its client map', () => {
    const t = mount();
    // World (1025, 25) is 25 units into the inset at 2x: canvas (150, 50), client (10 + 300, 20 + 100).
    expect(t.view().worldToClient!(1025, 25)).toEqual({ x: LEFT + 300, y: TOP + 100 });
  });

  it('measures a snap subject\'s boxes through the camera of the view the gesture runs in', () => {
    const t = mount();
    const snap = t.view().snap as SnapDep;
    snap.begin({ gesture: 'move', press: { x: 0, y: 0 } });
    expect(t.boxesFor.at(-1)?.get()).toEqual(INSET_VIEW);
    snap.begin({ gesture: 'move', press: { x: 0, y: 0 }, viewId: null });
    expect(t.boxesFor.at(-1)).toBeUndefined();
  });
});

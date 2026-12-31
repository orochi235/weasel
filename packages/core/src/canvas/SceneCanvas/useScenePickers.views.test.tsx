/** A pick routed to a declared `<CanvasView>` sees the scene as that view draws it. */
import { describe, it, expect } from 'vitest';
import { act, fireEvent, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useScene } from 'core/scene/useScene';
import { asNodeId } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { useSceneAdapter } from 'canvas/sceneAdapter/useSceneAdapter';
import { ViewRegistryProvider, useOptionalViewRegistry, type ViewRegistry } from '../subviews/viewRegistry';
import { useScenePickers } from './useScenePickers';
import { useSceneCanvasChrome } from './useSceneChrome';

type Pose = { x: number; y: number; width: number; height: number };
const SURFACE: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const INSET: View = { x: 7, y: 9, scale: { x: 2, y: 2 } };
const DIMS = { width: 100, height: 100, dpr: 1 };
const wrapper = ({ children }: { children: ReactNode }) => <ViewRegistryProvider>{children}</ViewRegistryProvider>;

function declare(registry: ViewRegistry, layerIsPainted: (layer: string) => boolean, gate?: object) {
  act(() => {
    registry.attachSurface({
      view: () => SURFACE, dims: () => DIMS, clientToWorld: (x: number, y: number) => [x, y], claimsAbove: () => false, painted: () => registry.list().map((reg) => reg.layer),
    } as never);
    registry.register({
      id: 'inset', order: 0, interactive: true, paint: true, held: 'camera',
      layer: { resolvable: () => ({ id: 'inset', view: INSET, rect: { x: 0, y: 0, width: 100, height: 100 } }) },
      layerIsPainted, layerRanks: () => null,
      ...gate,
    } as never, {});
  });
}

describe('useScenePickers, a pick asked by a declared view', () => {
  it("judges the view's layers, not the surface's", () => {
    const { result } = renderHook(() => {
      const scene = useScene<object, 'default' | 'notes', Pose>({
        systemLayers: [{ id: 'default' }, { id: 'notes' }],
        initial: [{ id: asNodeId('n'), kind: 'mark', layer: 'notes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} }],
      });
      const adapter = useSceneAdapter(scene);
      return { registry: useOptionalViewRegistry()!, pickers: useScenePickers({ scene, adapter, getView: () => SURFACE }) };
    }, { wrapper });
    declare(result.current.registry, (layer) => layer !== 'notes');
    expect(result.current.pickers.pickEveryIn({ x: 50, y: 50 }, null)).toEqual(['n']);
    expect(result.current.pickers.pickEveryIn({ x: 50, y: 50 }, 'inset')).toEqual([]);
  });
});

describe('useScenePickers.boundsIn, a box asked by a declared view', () => {
  it('includes a member at the position its own layer draws it', () => {
    const { result } = renderHook(() => {
      const group = asNodeId('g');
      const scene = useScene<object, 'main' | 'back', Pose>({
        systemLayers: [{ id: 'main' }, { id: 'back', parallax: { pan: 0.5 } }],
        initial: [
          { id: group, kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
          { id: asNodeId('m'), parent: group, kind: 'mark', layer: 'back', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
        ],
      });
      const adapter = useSceneAdapter(scene);
      return useScenePickers({ scene, adapter, getView: () => ({ ...SURFACE, x: 100 }) });
    }, { wrapper });
    const child = result.current.boundsOf('m')!;
    const group = result.current.boundsOf('g')!;
    expect(child.x).toBe(50);
    expect(group.x + group.width).toBe(60);
  });

  it("boxes a parallax node where that view's camera draws it, and where the surface's does for none", () => {
    const { result } = renderHook(() => {
      const scene = useScene<object, 'back', Pose>({
        systemLayers: [{ id: 'back', parallax: { pan: 0.5 } }],
        initial: [{ id: asNodeId('hill'), kind: 'mark', layer: 'back', pose: { x: 0, y: 0, width: 50, height: 50 }, data: {} }],
      });
      const adapter = useSceneAdapter(scene);
      return { registry: useOptionalViewRegistry()!, pickers: useScenePickers({ scene, adapter, getView: () => SURFACE }) };
    }, { wrapper });
    declare(result.current.registry, () => true);
    const { pickers } = result.current;
    expect(pickers.boundsIn('hill')).toEqual(pickers.boundsOf('hill'));
    expect(pickers.boundsIn('hill', null)).toEqual(pickers.boundsOf('hill'));
    expect(pickers.boundsIn('hill', 'inset')).toEqual(pickers.boundsOf('hill', INSET));
    expect(pickers.boundsIn('hill', 'inset')).not.toEqual(pickers.boundsIn('hill'));
  });
});

describe('useSceneCanvasChrome hover in a declared view', () => {
  it("asks the picker with the view's whole camera", () => {
    const asked: unknown[] = [];
    const el = document.createElement('div');
    const { result } = renderHook(() => ({
      registry: useOptionalViewRegistry()!,
      chrome: useSceneCanvasChrome({
        source: {
          getMode: () => ({ id: 'default' }) as never, getFocused: undefined, resizable: undefined,
          editingAnchors: () => false, device: { canHover: true } as never,
        },
        rules: { enabled: { presets: [] } as never, selectable: true, chromeVisibility: undefined },
        hover: {
          canvasApiRef: { current: { clientToWorld: (x: number, y: number) => [x, y] } as never },
          nodeAtPointRef: { current: ((_w: unknown, view: unknown) => { asked.push(view); return { id: 'n' }; }) as never },
          scene: { subscribe: () => () => {} }, subscribeView: () => () => {},
        },
        selection: [] as readonly NodeId[],
        viewRef: { current: SURFACE },
        dispatcher: { getActiveAction: () => ({ kind: null, id: null }) },
      }),
    }), { wrapper });
    declare(result.current.registry, () => true);
    result.current.chrome.trackHoverOn(el);
    fireEvent.pointerMove(el, { clientX: 5, clientY: 5 });
    expect(asked.at(-1)).toMatchObject({ x: 7, y: 9, scale: INSET.scale, viewId: 'inset' });
  });

  it('asks with the pick view a press routed to that view takes, gate included', () => {
    const asked: { layerIsPainted?: (layer: string) => boolean }[] = [];
    const el = document.createElement('div');
    const { result } = renderHook(() => {
      const scene = useScene<object, 'default' | 'notes', Pose>({
        systemLayers: [{ id: 'default' }, { id: 'notes' }],
        initial: [{ id: asNodeId('n'), kind: 'mark', layer: 'notes', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} }],
      });
      const adapter = useSceneAdapter(scene);
      return {
        registry: useOptionalViewRegistry()!,
        pickers: useScenePickers({ scene, adapter, getView: () => SURFACE }),
        chrome: useSceneCanvasChrome({
          source: {
            getMode: () => ({ id: 'default' }) as never, getFocused: undefined, resizable: undefined,
            editingAnchors: () => false, device: { canHover: true } as never,
          },
          rules: { enabled: { presets: [] } as never, selectable: true, chromeVisibility: undefined },
          hover: {
            canvasApiRef: { current: { clientToWorld: (x: number, y: number) => [x, y] } as never },
            nodeAtPointRef: { current: ((_w: unknown, view: never) => { asked.push(view); return null; }) as never },
            scene, subscribeView: () => () => {},
          },
          selection: [] as readonly NodeId[],
          viewRef: { current: SURFACE },
          dispatcher: { getActiveAction: () => ({ kind: null, id: null }) },
        }),
      };
    }, { wrapper });
    // A registration whose gate is a method, as `ViewRegistration` declares it.
    declare(result.current.registry, () => true, {
      hidden: 'notes',
      layerIsPainted(this: { hidden: string }, layer: string) { return layer !== this.hidden; },
    });
    expect(result.current.pickers.pickEveryIn({ x: 50, y: 50 }, 'inset')).toEqual([]);
    result.current.chrome.trackHoverOn(el);
    fireEvent.pointerMove(el, { clientX: 5, clientY: 5 });
    expect(asked.at(-1)?.layerIsPainted?.('notes')).toBe(false);
  });
});

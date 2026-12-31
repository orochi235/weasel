import { useCallback, useRef, useState } from 'react';
import { paintedLayers, type Dims, type RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { LayerHit } from 'affordances/types';
import { isVisibleFrom } from '../nodeDraw/drawEnvelope';
import { layerAffordance } from '../hitTargets/affordanceAt';
import type { CanvasProps } from '../surface/canvasProps';
import type { SurfaceHandle } from '../subviews/viewRegistry';

/** Which layers reach the screen, and which chrome within them. */
export type LayerGate = Pick<CanvasProps<unknown>, 'getIsVisible' | 'layerVisibility' | 'layerOrder'>;

export const alwaysVisible = (_id: string): boolean => true;
export const NO_LAYER_VISIBILITY: Record<string, boolean> = {};

/** Hit-test registered layers against a given frame, topmost first. */
export type HitTestExtrasIn = (
  worldX: number, worldY: number, view: View, dims: Dims, data: unknown, only?: readonly RenderLayer<unknown>[],
) => { layerId: string; hit: LayerHit } | null;

export interface ExtraLayers {
  /** Registered layers, in registration order. */
  extrasRef: { readonly current: ReadonlySet<RenderLayer<unknown>> };
  /** Bumped on every registration and removal, so a memo reading `extrasRef` re-runs. */
  extrasVersion: number;
  registerLayer(layer: RenderLayer<unknown>): () => void;
  painted(): readonly RenderLayer<unknown>[];
  /** Whether `layer` is registered and among those the surface paints. */
  isLayerPainted(layer: RenderLayer<unknown>): boolean;
  hitTestExtrasIn: HitTestExtrasIn;
  pressIn: SurfaceHandle['pressIn'];
}

/** Layers attached from outside the `layers` prop (a HUD, a loupe), and
 *  hit-testing over them and then over `slotLayersRef`'s, the slot stack in
 *  paint order: the topmost painted is asked first. */
export function useExtraLayers(
  gateRef: { readonly current: LayerGate },
  slotLayersRef: { readonly current: readonly RenderLayer<unknown>[] },
  compose: (extras: ReadonlySet<RenderLayer<unknown>>) => readonly RenderLayer<unknown>[],
): ExtraLayers {
  const [extrasVersion, setExtrasVersion] = useState(0);
  const extrasRef = useRef<Set<RenderLayer<unknown>>>(new Set());
  // One layer object can be registered by several owners; it stays until the
  // last lets go, at the place of its newest registration still held.
  const holdsRef = useRef(new Map<RenderLayer<unknown>, number[]>());
  const seqRef = useRef(0);
  const registerLayer = useCallback((layer: RenderLayer<unknown>) => {
    const holds = holdsRef.current;
    const seq = seqRef.current++;
    holds.set(layer, [...(holds.get(layer) ?? []), seq]);
    extrasRef.current.delete(layer);
    extrasRef.current.add(layer);
    setExtrasVersion(n => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const left = (holds.get(layer) ?? []).filter((s) => s !== seq);
      if (left.length > 0) holds.set(layer, left);
      else holds.delete(layer);
      extrasRef.current = new Set([...holds.keys()].sort((a, b) => holds.get(a)!.at(-1)! - holds.get(b)!.at(-1)!));
      setExtrasVersion(n => n + 1);
    };
  }, []);

  const painted = useCallback((): RenderLayer<unknown>[] => {
    const gate = gateRef.current;
    return paintedLayers(compose(extrasRef.current), gate.layerVisibility ?? NO_LAYER_VISIBILITY, gate.layerOrder);
  }, [compose, gateRef]);

  // Asked of the whole stack by identity: under a `layerOrder`, one of several layers sharing an id paints.
  const isLayerPainted = useCallback((layer: RenderLayer<unknown>): boolean => (
    extrasRef.current.has(layer) && painted().includes(layer)
  ), [painted]);

  // Registered layers paint above every slot unless `layerOrder` says otherwise;
  // the topmost painted gets first refusal. `<SceneCanvas>` folds this into its
  // `affordanceAt` thunk; Canvas has the layers but not the dispatcher.
  const hitTestExtrasIn = useCallback<HitTestExtrasIn>((worldX, worldY, view, dims, data, only) => {
    const own = new Set([...slotLayersRef.current, ...extrasRef.current]);
    const gate = gateRef.current;
    const stack = only ?? painted();
    const isVisible = isVisibleFrom(data) ?? gate.getIsVisible?.() ?? alwaysVisible;
    for (let i = stack.length - 1; i >= 0; i--) {
      const layer = stack[i]!;
      if (!layer.hitTest || !own.has(layer)) continue;
      const hit = layer.hitTest(worldX, worldY, data, view, dims, isVisible);
      if (hit) return { layerId: layer.id, hit };
    }
    return null;
  }, [gateRef, slotLayersRef, painted]);

  const pressIn = useCallback<SurfaceHandle['pressIn']>((worldX, worldY, view, dims, data, stack, marker) => {
    const own = new Set([...slotLayersRef.current, ...extrasRef.current]);
    const isVisible = isVisibleFrom(data) ?? gateRef.current.getIsVisible?.() ?? alwaysVisible;
    for (let i = stack.length - 1; i >= 0; i--) {
      const layer = stack[i]!;
      const grab = marker(layer);
      if (grab !== undefined) {
        if (grab) return grab;
        continue;
      }
      if (!layer.hitTest || !own.has(layer)) continue;
      const hit = layer.hitTest(worldX, worldY, data, view, dims, isVisible);
      if (hit) return layerAffordance(layer.id, hit);
    }
    return null;
  }, [gateRef, slotLayersRef]);

  return { extrasRef, extrasVersion, registerLayer, painted, isLayerPainted, hitTestExtrasIn, pressIn };
}

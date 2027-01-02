import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { useSceneAdapter } from '../sceneAdapter/useSceneAdapter';
import { createLodState } from '../lod/lodState';
import { mergeLayersWithDefaults } from './mergeLayers';
import { useSceneSlotLayers } from './useSceneSlotLayers';

const boundsOf = () => null;
const previewIds = () => null;

describe('useSceneSlotLayers', () => {
  it('keeps its scene layers across renders that pass an equal inline tiles literal', () => {
    const scene = createScene<object, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const slot = mergeLayersWithDefaults(undefined).scene;
    let box: [number, number, number, number] = [0, 0, 10, 10];
    const { result, rerender } = renderHook(() => {
      const adapter = useSceneAdapter(scene);
      return useSceneSlotLayers({
        slot: slot as never, scene, adapter: adapter as never, alphaFor: undefined, paintOverrides: undefined,
        boundsOf, previewIds, tiles: { l: { tilePx: 256, bounds: () => box } },
      });
    });
    const first = result.current.layers;
    expect(first).toBeDefined();
    rerender();
    expect(result.current.layers).toBe(first);
    box = [0, 0, 20, 20];
    const tiles = (result.current.config as { tiles?: Record<string, { bounds?: () => unknown }> }).tiles;
    expect(tiles?.l.bounds?.()).toEqual([0, 0, 20, 20]);
  });

  it('keeps the tile sources when a new override rewires the slot', () => {
    const scene = createScene<object, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const slot = mergeLayersWithDefaults(undefined).scene;
    let paintOverrides: Map<string, object> | undefined;
    const { result, rerender } = renderHook(() => {
      const adapter = useSceneAdapter(scene);
      return useSceneSlotLayers({
        slot: slot as never, scene, adapter: adapter as never, alphaFor: undefined, paintOverrides: paintOverrides as never,
        boundsOf, previewIds, tiles: { l: { tilePx: 256 } },
      });
    });
    const sourceOf = () => (result.current.config as { tileSourceFor?: (l: string) => unknown }).tileSourceFor;
    const first = result.current.config;
    const sources = sourceOf();
    expect(sources).toBeDefined();
    paintOverrides = new Map();
    rerender();
    expect(result.current.config).not.toBe(first);
    expect(sourceOf()).toBe(sources);
  });

  it('makes new tile sources for another painter', () => {
    const scene = createScene<object, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
    const paintBounds = () => null;
    const slotOf = () => mergeLayersWithDefaults({ scene: { drawOne: () => [], paintBounds } } as never).scene;
    let slot = slotOf();
    const { result, rerender } = renderHook(() => {
      const adapter = useSceneAdapter(scene);
      return useSceneSlotLayers({
        slot: slot as never, scene, adapter: adapter as never, alphaFor: undefined, paintOverrides: undefined,
        boundsOf, previewIds, tiles: { l: { tilePx: 256 } },
      });
    });
    const sources = () => (result.current.config as { tileSourceFor?: unknown }).tileSourceFor;
    const first = sources();
    rerender();
    expect(sources()).toBe(first);
    slot = slotOf();
    rerender();
    expect(sources()).not.toBe(first);
  });

  it('drops the level-of-detail record of a scene layer it no longer paints', () => {
    const scene = createScene<object, string, RectPose>({ systemLayers: [{ id: 'a' }] });
    scene.addLayer({ id: 'b', name: 'b' });
    const id = scene.add({
      kind: 'mark', layer: 'b', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
      lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 5 }],
    });
    const lodState = createLodState();
    const slot = mergeLayersWithDefaults(undefined).scene;
    const { result } = renderHook(() => {
      const adapter = useSceneAdapter(scene);
      return useSceneSlotLayers({
        slot: slot as never, scene, adapter: adapter as never, alphaFor: undefined, paintOverrides: undefined,
        boundsOf, previewIds, lodState,
      });
    });
    const frame = () => {
      for (const { layer } of result.current.layers!.layers) {
        layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
      }
    };
    frame();
    expect(lodState.rungOf(id)).toBe('full');
    act(() => { scene.removeLayer('b'); });
    frame();
    expect(result.current.layers!.layers.map((l) => l.key)).toEqual(['scene:a']);
    expect(lodState.rungOf(id)).toBeUndefined();
  });
});

it('damages tiles when a gesture changes only its hidden source IDs', () => {
  const scene = createScene<object, 'l', RectPose>({ systemLayers: [{ id: 'l' }] });
  const id = asNodeId('mark');
  scene.add({ id, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  const slot = mergeLayersWithDefaults(undefined).scene;
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
  let hidden: string[] = [];
  const previewIds = () => hidden;
  const { result } = renderHook(() => useSceneSlotLayers({
    slot, scene, adapter: useSceneAdapter(scene), alphaFor: undefined, paintOverrides: undefined,
    boundsOf, previewIds, previewChanges: subscribe, tiles: { l: {} },
  }));
  const damage = result.current.layers!.layers[0]!.layer.tiles!.damage!;
  damage.since();
  for (const ids of [[id], []]) {
    hidden = ids;
    act(() => { for (const listener of listeners) listener(); });
    expect(damage.since()).not.toEqual([]);
  }
});

import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';
import { useSceneAdapter } from '../useSceneAdapter';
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
});

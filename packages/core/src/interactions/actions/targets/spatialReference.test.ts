import { describe, expect, it } from 'vitest';
import { movesKey, resolveSpatialReference, type SpatialReferenceSources } from './spatialReference';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/geometry/rectPose';
import type { Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';

const src = (pointer: { x: number; y: number } | null): SpatialReferenceSources => ({
  pointer: () => pointer,
  nodeBounds: (id) => (id === 'k' ? { x: 1, y: 2, width: 3, height: 4 } : null),
});

describe('resolveSpatialReference', () => {
  it('resolves the pointer to a zero-size rect, or null without one', () => {
    expect(resolveSpatialReference('pointer', src({ x: 5, y: 6 }))).toEqual({ x: 5, y: 6, width: 0, height: 0 });
    expect(resolveSpatialReference('pointer', src(null))).toBeNull();
  });

  it('takes a point as a zero-size rect and a rect as itself', () => {
    expect(resolveSpatialReference({ x: 1, y: 2 }, src(null))).toEqual({ x: 1, y: 2, width: 0, height: 0 });
    expect(resolveSpatialReference({ x: 1, y: 2, width: 3, height: 4 }, src(null)))
      .toEqual({ x: 1, y: 2, width: 3, height: 4 });
  });

  it('takes a rect with a negative extent as the box it spans', () => {
    expect(resolveSpatialReference({ x: 100, y: 100, width: -40, height: -20 }, src(null)))
      .toEqual({ x: 60, y: 80, width: 40, height: 20 });
  });

  it("resolves a node to its bounds, and a missing one to null", () => {
    expect(resolveSpatialReference({ node: 'k' as NodeId }, src(null))).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    expect(resolveSpatialReference({ node: 'gone' as NodeId }, src(null))).toBeNull();
  });

  it('answers null for a malformed value', () => {
    expect(resolveSpatialReference('elsewhere', src({ x: 0, y: 0 }))).toBeNull();
    expect(resolveSpatialReference({ x: '1', y: 2 }, src(null))).toBeNull();
    expect(resolveSpatialReference({ x: NaN, y: 2 }, src(null))).toBeNull();
    expect(resolveSpatialReference({ x: 10, y: 10, width: '40', height: 20 }, src(null))).toBeNull();
    expect(resolveSpatialReference({ x: 10, y: 10, width: 40, height: null }, src(null))).toBeNull();
    expect(resolveSpatialReference({ x: 1, y: 2, width: Infinity, height: 4 }, src(null))).toBeNull();
    expect(resolveSpatialReference({ x: 1, y: 2, width: 3, height: NaN }, src(null))).toBeNull();
  });
});

describe('movesKey', () => {
  /** A connector drawn between two anchors: its path derives from them, its pose from neither. */
  function connector() {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 300, y: 200, width: 10, height: 10 } });
    const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 500, y: 260, width: 10, height: 10 } });
    const other = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 10, height: 10 } });
    const edge = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 0, height: 0 }, dependsOn: [a, b],
      derivePath: (): Path | null => null,
    });
    return { scene, a, b, other, edge };
  }

  it('catches an endpoint a connector key is drawn from, and leaves the rest', () => {
    const { scene, a, b, other, edge } = connector();
    expect(movesKey(scene as never, { node: edge }, a)).toBe(true);
    expect(movesKey(scene as never, { node: edge }, b)).toBe(true);
    expect(movesKey(scene as never, { node: edge }, other)).toBe(false);
  });

  it('keeps endpoints still when a key reads their connector through a derivation chain', () => {
    const { scene, a, b, other, edge } = connector();
    const label = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 1, height: 1 },
      dependsOn: [edge], derivePose: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    });
    const badge = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 1, height: 1 },
      dependsOn: [label], derivePath: () => null,
    });
    expect(movesKey(scene as never, { node: label }, a)).toBe(true);
    expect(movesKey(scene as never, { node: badge }, b)).toBe(true);
    expect(movesKey(scene as never, { node: badge }, other)).toBe(false);
  });

  it('leaves a connector when an endpoint is the key', () => {
    const { scene, a, edge } = connector();
    expect(movesKey(scene as never, { node: a }, edge)).toBe(false);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { sceneOfPaths } from './testing/sessionDep';
import { rotationSnapSource } from './rotationSource';
import type { AngleCollect } from './types';

function sceneWithTargets() {
  const scene = sceneOfPaths([]);
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: {}, hidden: false });
  const b = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: {}, hidden: true });
  const me = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: {} });
  return { scene, a, b, me };
}

const QUARTERS = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];

describe('rotationSnapSource', () => {
  it('reads the other nodes\' rotations once per gesture and scene version, not every frame', () => {
    const { scene, a, b, me } = sceneWithTargets();
    scene.overrides.set(b, { hidden: false });
    const rotationOf = vi.fn((id: string) => (id === a ? 0.3 : 0.7));
    const q = {
      pivot: { x: 0, y: 0 }, press: { x: 1, y: 0 }, theta0: 0, theta: 0.2, ids: [me], exclude: [me],
      mods: { suspend: false, constrain: false }, scene, rotationOf,
    } satisfies AngleCollect;
    const source = rotationSnapSource();
    const angles = () => [...source.angles!(q)].map((a) => a.angle);

    expect(angles()).toEqual([...QUARTERS, 0.3, 0.7]);
    expect(angles()).toEqual([...QUARTERS, 0.3, 0.7]);
    expect(rotationOf).toHaveBeenCalledTimes(2);
    scene.overrides.set(a, { hidden: true });
    expect(angles()).toEqual([...QUARTERS, 0.7]);
    expect(rotationOf).toHaveBeenCalledTimes(3);
  });

  it('reads the rotations again each frame when what the view draws keeps no generation', () => {
    const { scene, me } = sceneWithTargets();
    let drawn = true;
    const q = {
      pivot: { x: 0, y: 0 }, press: { x: 1, y: 0 }, theta0: 0, theta: 0.2, ids: [me], exclude: [me],
      mods: { suspend: false, constrain: false }, scene, rotationOf: () => 0.6,
      drawnAs: () => (drawn ? 'full' : null), drawnGeneration: Number.NaN,
    } satisfies AngleCollect;
    const source = rotationSnapSource();
    const angles = () => [...source.angles!(q)].map((a) => a.angle);
    expect(angles()).toEqual([...QUARTERS, 0.6]);
    drawn = false;
    expect(angles()).toEqual(QUARTERS);
  });
});

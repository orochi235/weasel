/** Counterexamples `sources.pbt.test.ts` shrank to, kept as plain examples. */
import { describe, expect, it } from 'vitest';
import type { SnapCollect } from '@weasel-js/core';
import type { Vec3 } from '@weasel-js/geom/3d';
import { groundGridSource } from './sources';
import { createCamera } from '../orbit/camera';
import { ballReach } from './reach.fixture';

/** A world for a grid source, which reads only its `up`. */
const GROUND = { viewport: () => ({ camera: createCamera({}), width: 800, height: 600 }) };

const at = (p: Vec3): SnapCollect<Vec3> => ({ gesture: 'point', probes: [{ id: 'p', at: p, role: 'pointer' }], delta0: { x: 0, y: 0, z: 0 }, exclude: [], ...ballReach(1) });

describe('groundGridSource (shrunk)', () => {
  it('offers no line along an axis where lines a step apart are one number', () => {
    const lines = [...groundGridSource({ world: GROUND, step: 0.001 }).collect(at({ x: 0, y: 0, z: 17592186044416 }))];
    expect(lines.map((l) => (l.locus.at as Vec3).x)).toEqual([0, 0.001]);
  });
});

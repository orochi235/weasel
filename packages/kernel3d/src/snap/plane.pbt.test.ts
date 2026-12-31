/** An unconstrained gesture's input flat is its plane through δ-space's origin. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { groundAxes } from '../world/ground';
import { direction, runs, timeoutFor, v3 } from '../pbt.fixture';
import { inputFlat3d } from './plane';

const RUNS = 300;
const T = timeoutFor(RUNS, 1);

describe('inputFlat3d, property', () => {
  it('is the plane itself through the origin while no constraint is held', async () => {
    await fc.assert(fc.property(direction, v3(10), v3(10), fc.constantFrom(undefined, 'axis' as const, 'aspect' as const), fc.boolean(), (up, d0, about, c, held) => {
      const { u, v } = groundAxes(up).dirs;
      const basis = [u, v] as const;
      const flat = inputFlat3d(c, held && c !== 'axis', basis, d0, about);
      expect(flat.at).toEqual([0, 0, 0]);
      expect(flat.dirs).toEqual(basis.map((e) => [e.x, e.y, e.z]));
    }), runs(RUNS));
  }, T);
});

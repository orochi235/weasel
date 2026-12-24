import { describe, expect, it } from 'vitest';
import { createArapSolver, type ArapStep } from './arap';
import { barS } from './foldCases';
import { pinWarpSolve } from './pinWarp';

describe('createArapSolver', () => {
  it('places a pinned vertex no triangle uses on its target', () => {
    const mesh = {
      vertices: Float64Array.from([0, 0, 10, 0, 0, 10, 50, 50]),
      triangles: Uint32Array.from([0, 1, 2]),
    };
    const at = createArapSolver(mesh, [0, 1, 3]).solve([5, 0, 15, 0, 70, 40]);
    expect([at[6], at[7]]).toEqual([70, 40]);
  });

  const islands = () => ({
    vertices: Float64Array.from([0, 0, 10, 0, 0, 10, 100, 0, 110, 0, 100, 10]),
    triangles: Uint32Array.from([0, 1, 2, 3, 4, 5]),
  });

  it('keeps the rest positions it was factored over when the mesh buffer is reused', () => {
    const mesh = islands();
    const solver = createArapSolver(mesh, [0, 3]);
    mesh.vertices.fill(7);
    const at = solver.solve([5, 0, 100, 20]);
    [5, 0, 15, 0, 5, 10, 100, 20, 110, 20, 100, 30].forEach((v, i) => expect(at[i]).toBeCloseTo(v, 9));
  });

  it('moves an unpinned piece by the first target of a vertex pinned twice, as the pinned one goes', () => {
    const at = createArapSolver(islands(), [0, 0]).solve([10, 0, 20, 0]);
    expect(Array.from(at)).toEqual([10, 0, 20, 0, 10, 10, 110, 0, 120, 0, 110, 10]);
  });

  it('reports a pass that runs out of rounds tangled as a fallback step of its own', () => {
    const steps: ArapStep[] = [];
    const solved = pinWarpSolve(barS.shape, barS.pins, { injectiveIterations: 1, trace: (s) => steps.push(s) });
    const names = steps.map((s) => `${s.stage} ${s.round}`);
    expect(new Set(names).size).toBe(names.length);
    expect(names.slice(-2)).toEqual(['injective 1', 'fallback 1']);
    const attempt = steps.find((s) => s.stage === 'injective' && s.round === 1)!;
    const result = steps.at(-1)!;
    expect(Array.from(result.vertices)).toEqual(Array.from(solved!.vertices));
    expect(Array.from(attempt.vertices)).not.toEqual(Array.from(result.vertices));
  });
});

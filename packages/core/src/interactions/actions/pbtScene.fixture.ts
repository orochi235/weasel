/**
 * The scene, deps, run counts and tally the interaction actions' property tests share. Free of fast-check, so
 * `@weasel-js/core/test-seams` can hand them to another package's tests without making fast-check a dependency.
 */
import type { ActionDeps } from '@weasel-js/routing';
import { createScene } from 'core/scene/scene';
import type { NodeId, Scene } from 'core/scene/types';
import type { RectPose } from 'core/geometry/rectPose';

/** `{ numRuns: n }`, or the count in `WEASEL_PBT_RUNS` when it is a whole number above `n`: a deep run on the fleet
 *  raises every property's at once, from a fresh seed. A lower count is ignored, since each property's coverage floors were set for its own. */
export function runs(n: number): { numRuns: number; seed?: number } {
  const deep = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
  return Number.isSafeInteger(deep) && deep > n ? { numRuns: deep, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: n };
}

/** A test timeout for a property costing about `msPerRun` a run, at the count {@link runs} settles on. */
export function timeoutFor(n: number, msPerRun: number): number {
  return Math.max(5_000, runs(n).numRuns * msPerRun);
}

/** The scene the drag properties run on: no data, and the layers `main` and `top`. */
export type TestScene = Scene<Record<string, never>, 'main' | 'top', RectPose>;

/** An empty {@link TestScene}. */
export function makeScene(): TestScene {
  return createScene<Record<string, never>, 'main' | 'top'>({ systemLayers: [{ id: 'main' }, { id: 'top' }] }) as TestScene;
}

/** The deps an immediate action reads, over a real scene, acting on its own selection. */
export function depsOf(scene: TestScene): ActionDeps {
  return {
    scene,
    operands: {
      get: () => [...scene.getSelection()],
      set: (next: readonly NodeId[]) => scene.setSelection([...next]),
    },
  } as unknown as ActionDeps;
}

/** A tally of what a property exercised, so a run whose inputs all fell through fails rather than passes. */
export function tally(): { count(what: string): void; get(what: string): number; dump(): string } {
  const m = new Map<string, number>();
  return {
    count: (what) => { m.set(what, (m.get(what) ?? 0) + 1); },
    get: (what) => m.get(what) ?? 0,
    dump: () => JSON.stringify([...m].sort()),
  };
}

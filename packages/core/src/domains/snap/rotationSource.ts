import { nodeGates } from 'core/scene/nodeState/nodeGates';
import { shownGateSource } from 'core/scene/nodeState/nodeAsShown';
import type { AngleCandidate, AngleCollect, SnapSource } from './types';

const QUARTER = Math.PI / 2;

/**
 * A rotate's angle targets: every quarter turn, and the world rotation of
 * every other visible node that can turn. Shift's step is the rotate's own.
 * Every `<SceneCanvas>` asks it, under the id `'rotation'`.
 */
export function rotationSnapSource(): SnapSource {
  const byScene = new WeakMap<NonNullable<AngleCollect['scene']>, { key: readonly unknown[]; angles: number[] }>();
  const nodeAngles = (q: AngleCollect): readonly number[] => {
    const { scene, rotationOf } = q;
    if (!scene || !rotationOf) return [];
    const cached = byScene.get(scene);
    const key = [scene.getVersion(), scene.overrides?.getGeneration(), rotationOf, q.exclude, q.drawnGeneration];
    // `===`, not `Object.is`: a `drawnGeneration` of NaN, a record that cannot say, must never match.
    if (cached && key.every((k, i) => k === cached!.key[i])) return cached.angles;
    const exclude = new Set(q.exclude);
    const angles: number[] = [];
    const gates = nodeGates(shownGateSource(scene));
    for (const id of scene.nodes.keys()) {
      if (exclude.has(id) || gates.hidden(id) || q.drawnAs?.(id) === null) continue;
      const angle = rotationOf(id);
      if (angle !== undefined && Number.isFinite(angle)) angles.push(angle);
    }
    byScene.set(scene, { key, angles });
    return angles;
  };
  return {
    id: 'rotation',
    roles: [],
    gestures: ['rotate'],
    collect: () => [],
    *angles(q): Iterable<AngleCandidate> {
      for (let k = 0; k < 4; k++) yield { angle: k * QUARTER };
      for (const angle of nodeAngles(q)) yield { angle };
    },
  };
}

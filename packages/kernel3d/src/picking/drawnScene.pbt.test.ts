/**
 * The differential test's 3D picks: what a ray meets, held to the rules the painter draws a scene by. A 3D host
 * paints with a loop of its own, so the rules stand in for it. See core's `canvas/testing/drawnScene.pbt.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createScene, DRAWS_SELF, IDENTITY_POSE_COMPOSITION, nodeAsShown, nodeGates } from '@weasel-js/core';
import {
  drawnSpecFromForTests as drawnSpecFrom, isOperandForTests as isOperand, modelLockedForTests as modelLocked, modelPartsForTests as modelParts,
  nodeIdOfForTests as nodeIdOf, selfAndAboveForTests as selfAndAbove, type DrawnSpecForTests as DrawnSpec,
} from '@weasel-js/core/test-seams';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { worldPickIndex } from './pickIndex';
import { aabbOfPose, pose3, type Pose3 } from '../projection/pose3';
import type { World3d } from '../world/world';

const RUNS = 300;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));
/** How far apart along the ray the nodes sit, the later nearer. */
const STEP = 3;

/** `spec`'s flags and tree over boxes: each node's rect one unit deep, at a depth of its own. */
function sceneOf(spec: DrawnSpec) {
  const scene = createScene<null, string, Pose3>({
    composition: IDENTITY_POSE_COMPOSITION as never,
    systemLayers: spec.layers.map((l) => ({ id: l.id, annotation: l.annotation })),
    initial: spec.nodes.map(({ pose: p, ...n }, i) => ({
      id: nodeIdOf(i), kind: n.group && !n.consumes ? 'group' : 'mark', layer: n.layer, data: null,
      pose: pose3({ x: p.x + p.width / 2, y: p.y + p.height / 2, z: i * STEP }, { x: p.width, y: p.height, z: 1 }),
      ...(n.parent !== null ? { parent: nodeIdOf(n.parent) } : {}),
      ...(n.unpickable ? { pickable: false } : {}),
      ...(n.consumes ? { consumesChildren: true } : {}),
    })) as never,
  });
  spec.nodes.forEach((n, i) => {
    if (n.hidden) scene.setHidden(nodeIdOf(i), true);
    if (n.faded || n.hiddenOverride !== null) {
      scene.overrides.set(nodeIdOf(i), { ...(n.faded ? { alpha: 0 } : {}), ...(n.hiddenOverride !== null ? { hidden: n.hiddenOverride } : {}) });
    }
  });
  spec.nodes.forEach((n, i) => { if (n.locked) scene.setLocked(nodeIdOf(i), true); });
  for (const l of spec.layers) {
    if (!l.visible) scene.setLayerVisible(l.id, false);
    if (l.locked) scene.setLayerLocked(l.id, true);
  }
  scene.overrides.commit();
  return scene;
}

/** Whether node `i` draws itself, its ancestors counted. */
function drawsSelf(spec: DrawnSpec, i: number): boolean {
  const shown = (k: number) => spec.layers.find((l) => l.id === spec.nodes[k]!.layer)!.visible;
  const [self, ...above] = selfAndAbove(spec, i);
  return modelParts(spec.nodes[self!]!, shown(self!)).self && above.every((k) => modelParts(spec.nodes[k]!, shown(k)).children);
}

describe('a ray pick', () => {
  it('meets every box that draws itself and is in reach, the nearest last', async () => {
    const seen = tally();
    const half = fc.integer({ min: 0, max: 250 }).map((n) => n + 0.4);
    await fc.assert(fc.property(drawnSpec, fc.nat(), half, half, (spec, at, fx, fy) => {
      // Through one of the boxes most of the time.
      const aim = spec.nodes[at % spec.nodes.length]!.pose;
      const [x, y] = at % 5 === 0 ? [fx, fy] : [aim.x + (fx % aim.width), aim.y + (fy % aim.height)];
      const scene = sceneOf(spec);
      const world = { scene, viewport: () => { throw new Error('a ray needs no viewport'); }, bounds: (n: { pose: Pose3 }) => aabbOfPose(n.pose) } as unknown as World3d<null, string>;
      const got = worldPickIndex(world).onRay({ origin: { x, y, z: 1000 }, direction: { x: 0, y: 0, z: -1 } }, null);
      const gates = nodeGates({ layers: scene.layers, get: (id) => { const n = scene.get(id); return n && nodeAsShown(scene.overrides, n); } });
      spec.nodes.forEach((_n, i) => expect((gates.parts(nodeIdOf(i)) & DRAWS_SELF) !== 0, `n${i}`).toBe(drawsSelf(spec, i)));
      const on = spec.nodes.flatMap((n, i) => (x > n.pose.x && x < n.pose.x + n.pose.width && y > n.pose.y && y < n.pose.y + n.pose.height ? [i] : []));
      const want = on.filter((i) => drawsSelf(spec, i) && !spec.nodes[i]!.faded).filter((i) => {
        const why = modelLocked(spec, i) ? 'locked' : spec.nodes[i]!.unpickable ? 'unpickable'
          : spec.layers.find((l) => l.id === spec.nodes[i]!.layer)!.annotation ? 'annotation' : null;
        if (why) seen.count(why);
        return why === null;
      });
      expect(got.filter((id) => {
        // Answered for a host that lets a press into the node consuming it.
        const operand = isOperand(spec, Number(id.slice(1)));
        if (operand) seen.count('operand');
        return !operand;
      })).toEqual(want.map(nodeIdOf));
      if (want.length > 1) seen.count('stacked');
      if (on.length > want.length) seen.count('left out');
    }), runs(RUNS));
    for (const w of ['stacked', 'left out', 'locked', 'unpickable', 'annotation', 'operand']) seen.atLeast(w, 1);
  }, timeoutFor(RUNS, 40));
});

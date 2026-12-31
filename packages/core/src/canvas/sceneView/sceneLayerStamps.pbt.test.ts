/**
 * Property test of what a kept scene layer is keyed by: through a run of edits, a layer whose stamp did not move is
 * painted by the commands it was.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { asNodeId } from 'core/scene/types';
import { LAYERS, intBox, nodeIdOf, runs, timeoutFor } from '../testing/pbt.fixture';
import { buildDrawnScene, dataOf, drawnSpecFrom, type DrawnScene, type DrawnSpec } from '../testing/drawnScene.fixture';
import { paintCommands } from '../testing/drawnItems.fixture';
import { createSceneLayerStamps } from './sceneLayerStamps';

const RUNS = 150;

const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));

const EDITS = ['hide', 'pose', 'data', 'override', 'layer', 'parent', 'order', 'layerShown', 'remove'] as const;
const anEdit = fc.record({ kind: fc.constantFrom(...EDITS), at: fc.nat(), to: fc.nat(), box: intBox, on: fc.boolean() });

function apply(scene: DrawnScene, spec: DrawnSpec, e: { kind: (typeof EDITS)[number]; at: number; to: number; box: typeof spec.nodes[number]['pose']; on: boolean }): void {
  const i = e.at % spec.nodes.length;
  const id = nodeIdOf(i);
  const layer = LAYERS[e.to % LAYERS.length]!;
  if (e.kind !== 'layerShown' && !scene.get(id)) return;
  try {
    scene.unlocked(() => {
      switch (e.kind) {
        case 'hide': scene.setHidden(id, e.on); break;
        case 'pose': scene.setPose(id, e.box); break;
        case 'data': scene.update(id, { data: dataOf(spec.nodes[i]!, i, e.on) }); break;
        case 'override': scene.overrides.set(id, { pose: e.box } as never); scene.overrides.commit(); break;
        case 'layer': scene.setLayer(id, layer); break;
        case 'parent': scene.move(id, e.on ? asNodeId(nodeIdOf(e.to % spec.nodes.length)) : null); break;
        case 'order': scene.reorder(id, e.to % 4); break;
        case 'layerShown': scene.setLayerVisible(layer, e.on); break;
        case 'remove': scene.remove(id); break;
      }
    });
  } catch {
    // An edit the scene refuses leaves it as it was.
  }
}

describe('a kept scene layer', () => {
  it('is painted afresh whenever its commands would change', async () => {
    let kept = 0, moved = 0;
    await fc.assert(fc.property(drawnSpec, fc.array(anEdit, { minLength: 1, maxLength: 10 }), (spec, edits) => {
      const scene = buildDrawnScene(spec);
      const stampOf = createSceneLayerStamps(scene);
      const shown = () => {
        const groups = paintCommands(scene, spec);
        const on = scene.layers.filter((l) => l.visible !== false).map((l) => l.id);
        return new Map(on.map((l, k) => [l, { stamp: JSON.stringify(stampOf(l)), commands: JSON.stringify(groups[k]) }]));
      };
      let before = shown();
      for (const e of edits) {
        apply(scene, spec, e);
        const now = shown();
        for (const [l, was] of before) {
          const is = now.get(l);
          if (is === undefined) continue;
          if (is.stamp === was.stamp) {
            expect(is.commands, `layer ${l} after ${JSON.stringify(e)}`).toBe(was.commands);
            kept++;
          } else moved++;
        }
        before = now;
      }
    }), runs(RUNS));
    expect(kept).toBeGreaterThan(100);
    expect(moved).toBeGreaterThan(100);
  }, timeoutFor(RUNS, 100));
});

import { createScene, reconcileSpecs, worldPoseOf, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { DiagramSceneData, DiagramSpec } from '../dataTypes';
import { withDiagramRegistry } from '../edge';
import { diagramScene } from '../fromData';
import { editorScene, type EditorLook } from './editorMapping';
import { io, SKIP, w } from './skipFixture';
import type { EffectDoc } from './types';

const DOC: EffectDoc = {
  pipeline: {
    stages: ['a', 'b', 'c', 'd'].map((id) => io(id)),
    wires: [w(['a', 'out'], ['b', 'in']), w(['b', 'out'], ['c', 'in']), w(['c', 'out'], ['d', 'in'])],
    clusters: [{ id: 'outer', label: 'Outer', members: ['a', 'inner'] }, { id: 'inner', members: ['b', 'c'] }, { id: 'empty', members: [] }],
  },
  places: { a: { x: 40, y: 60 }, b: { x: 240, y: 90 } },
  clusterBoxes: { outer: { x: 0, y: 0, width: 700, height: 300 } },
};
const SKIPS: EffectDoc = { pipeline: { ...SKIP, clusters: [{ id: 'g', label: 'G', members: ['blur', 'mix'] }] }, places: {} };
const LOOKS: readonly EditorLook[] = ['nodeGraph', 'rack', 'lanes'];

const specsOf = (doc: EffectDoc, look: EditorLook) => {
  const drawn = editorScene(doc, look);
  return diagramScene(drawn.data, drawn.scene);
};
const sceneOf = (specs: readonly DiagramSpec[]) => createScene<DiagramSceneData, 'main', RectPose>({
  systemLayers: [{ id: 'main' }], initial: specs as DiagramSpec[], registry: withDiagramRegistry<RectPose>(),
});
const standing = (scene: ReturnType<typeof sceneOf>) => [...scene.renderOrderNodes()].map((n) => ({
  id: n.id, kind: n.kind, parent: n.parent, dependsOn: n.dependsOn, data: n.data, pickable: n.pickable, layout: n.layout, clip: n.clip,
  world: worldPoseOf(scene, n.id),
}));

describe('a mounted scene handed another look', () => {
  for (const [name, doc] of [['nested clusters', DOC], ['a collapsed skip', SKIPS]] as const) {
    for (const from of LOOKS) for (const to of LOOKS) {
      if (from === to) continue;
      it(`stands as one built in it: ${name}, ${from} to ${to}`, () => {
        const next = specsOf(doc, to);
        const before = specsOf(doc, from);
        const scene = sceneOf(before);
        reconcileSpecs(scene, before, next);
        expect(standing(scene)).toEqual(standing(sceneOf(next)));
      });
    }
  }
});

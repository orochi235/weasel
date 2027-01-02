import { describe, expect, it } from 'vitest';
import { createScene, documentPose, type RectPose, type Scene } from '@weasel-js/core';
import { avoidSceneInput } from '../avoid/sceneInput';
import { fullRoute } from '../avoid/dirty';
import { installAvoidRouting } from '../avoid/install';
import { labelObstacle } from '../avoid/labels';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import { edgeLabelSpec } from '../edgeLabel';
import type { DiagramEdge } from '../edgeTrait';
import { installHops } from '../hops/install';
import { HOPS_DOC_KEY } from '../hops/types';
import type { DiagramLabel } from '../labelTrait';
import { installLabelPlacement } from './install';

type HopScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

const connector = (id: string, from: string, to: string) => ({
  id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: {}, to: {}, router: 'avoid', route: [] } },
  dependsOn: [from as never, to as never], derivePath: EDGE_DERIVE_PATH,
});

/** `ab` runs along y = 30 from x = 100 to 400, over `cd`, which runs down x = 250. */
function load(label: DiagramLabel) {
  const scene: HopScene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withDiagramRegistry(),
    initial: [
      box('a', 0, 0), box('b', 400, 0), box('c', 200, -300), box('d', 200, 300),
      connector('cd', 'c', 'd'), connector('ab', 'a', 'b'), edgeLabelSpec('ab', 'note', { layer: 'main', label }),
    ] as never,
  });
  installHops(scene);
  return scene;
}

const labelBox = (scene: HopScene) => documentPose(scene, scene.get('ab/label' as never)!) as RectPose;

describe('a label on a connector with line jumps', () => {
  it.each<[string, DiagramLabel]>([
    ['at the jump', { at: 'mid' }],
    ['at a fraction past it', { at: 0.7, offset: 4 }],
    ['near a point over it', { at: { near: { x: 252, y: 10 } }, offset: -6 }],
  ])('%s stands where routing keeps clear for it, and where it stood without them', (_name, label) => {
    const scene = load(label);
    const before = labelBox(scene);
    scene.doc.set(HOPS_DOC_KEY, { size: 20 });
    const trait = (scene.get('ab' as never)!.data as { diagram: DiagramEdge }).diagram;
    expect(trait.hops?.length).toBe(1);
    const drawn = labelBox(scene);
    const edge = avoidSceneInput(scene).edges.find((e) => e.id === 'ab')!;
    const kept = labelObstacle('ab', edge.labels![0]!, fullRoute(edge))!.box;
    for (const k of ['x', 'y', 'width', 'height'] as const) {
      expect(drawn[k]).toBeCloseTo(kept[k], 4);
      expect(drawn[k]).toBeCloseTo(before[k], 4);
    }
  });

  it('dodges to a station measured along the route, not over the jump', () => {
    const cover = box('cover', 225, 0, 50, 24);
    const placed = [false, true].map((on) => {
      const scene = load({ at: 'mid', offset: 6 });
      installAvoidRouting(scene);
      installLabelPlacement(scene);
      if (on) scene.doc.set(HOPS_DOC_KEY, { size: 20 });
      const data = scene.get('ab' as never)!.data;
      scene.setLocked('ab' as never, true);
      scene.setLocked('cd' as never, true);
      scene.add(cover as never);
      expect(scene.get('ab' as never)!.data).toEqual(data);
      return (scene.get('ab/label' as never)!.data as { diagram: { label: DiagramLabel } }).diagram.label.placed;
    });
    expect(placed[0]).toBeDefined();
    expect(placed[1]!.at).toBeCloseTo(placed[0]!.at, 6);
    expect(placed[1]!.offset).toBeCloseTo(placed[0]!.offset, 6);
  });
});

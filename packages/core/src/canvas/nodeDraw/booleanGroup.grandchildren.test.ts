/** A group inside a boolean group is one operand: the union of what it shows. */
import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Path } from '@weasel-js/geom';
import { createScene } from 'core/scene/scene';
import { booleanGroupFields } from 'core/scene/derived/booleanGroup';
import { RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { documentOf } from 'core/scene/saving/documentOf';
import { derivedDepOf } from 'core/scene/posing/effectivePose';
import type { RectPose, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { PoseComposition } from 'core/scene/posing/composeFrame';
import { sceneDerivedPathOf, scenePaintedPoseOf } from './derivedPath';
import { scenePickSource } from '../picking/pickWalk';
import '../shapeTrait/NodeShape';
import './ownClip';

type Data = { shape?: string; boolean?: string };
const box = (x: number, y: number, width = 100, height = 100): RectPose => ({ x, y, width, height });

/** A boolean group of a back square at (0, 0), then a group holding two squares, at (50, 50) and (150, 50). */
function makeScene(op: string, composition?: PoseComposition<RectPose>) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }], ...(composition ? { composition } : {}) });
  const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: op } });
  scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0), data: { shape: 'rect' } });
  const inner = scene.add({ kind: 'group', layer: 'main', parent: group, pose: composition ? box(50, 50, 200, 100) : box(0, 0), data: {} });
  const a = scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: composition ? box(0, 0) : box(50, 50), data: { shape: 'rect' } });
  const b = scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: composition ? box(100, 0) : box(150, 50), data: { shape: 'rect' } });
  return { scene, group, inner, a, b };
}

const pathOf = (scene: Scene<Data, 'main', RectPose>, id: NodeId): Path | null | undefined => sceneDerivedPathOf(scene)(scene.get(id)!);
const covers = (path: Path | null | undefined, x: number, y: number) => path != null && pathContainsPoint(path, x, y);

describe('a group inside a boolean group', () => {
  it('subtracts as one operand, the union of its children', () => {
    const { scene, group } = makeScene('subtract');
    const p = pathOf(scene, group);
    expect([covers(p, 25, 25), covers(p, 75, 75), covers(p, 175, 75)]).toEqual([true, false, false]);
  });

  it('recomputes when a grandchild moves or is hidden', () => {
    const { scene, group, a, b } = makeScene('union');
    expect(covers(pathOf(scene, group), 225, 125)).toBe(true);
    scene.setPose(b, box(400, 400));
    expect(covers(pathOf(scene, group), 225, 125)).toBe(false);
    expect(covers(pathOf(scene, group), 450, 450)).toBe(true);
    scene.setHidden(a, true);
    expect(covers(pathOf(scene, group), 125, 125)).toBe(false);
  });

  it('places its children through its frame when the scene composes poses', () => {
    const { scene, group } = makeScene('subtract', RECT_POSE_COMPOSITION);
    for (const p of [pathOf(scene, group), derivedDepOf(documentOf(scene), group)!.path]) {
      expect([covers(p, 25, 25), covers(p, 75, 75), covers(p, 175, 75)]).toEqual([true, false, false]);
    }
  });

  it('notices a grandchild that moved under a pose override', () => {
    const { scene, group, b } = makeScene('union');
    expect(covers(pathOf(scene, group), 225, 125)).toBe(true);
    scene.overrides.set(b, { pose: box(400, 400) } as never);
    expect(covers(pathOf(scene, group), 450, 450)).toBe(true);
  });

  it('shows only what its clip lets through', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: 'union' } });
    const clipped = scene.add({ kind: 'group', layer: 'main', parent: group, pose: box(0, 0, 50, 100), data: {}, clip: 'outline' });
    scene.add({ kind: 'mark', layer: 'main', parent: clipped, pose: box(0, 0), data: { shape: 'rect' } });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(300, 0), data: { shape: 'rect' } });
    const p = pathOf(scene, group);
    expect([covers(p, 25, 50), covers(p, 75, 50), covers(p, 350, 50)]).toEqual([true, false, true]);
  });

  describe('whose clip shows none of its children', () => {
    /** A boolean group of a square at (0, 0) and a group clipped to (300, 0)–(350, 100) whose square sits at (0, 0); `clippedFirst` puts the group at the back. */
    function clippedAway(op: string, clippedFirst = false) {
      const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: op } });
      const addSquare = () => scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0, 0), data: { shape: 'rect' } });
      const addClipped = () => {
        const clipped = scene.add({ kind: 'group', layer: 'main', parent: group, pose: box(300, 0, 50, 100), data: {}, clip: 'outline' });
        scene.add({ kind: 'mark', layer: 'main', parent: clipped, pose: box(0, 0), data: { shape: 'rect' } });
      };
      if (clippedFirst) { addClipped(); addSquare(); } else { addSquare(); addClipped(); }
      return pathOf(scene, group);
    }

    it('makes an intersection empty', () => {
      expect(covers(clippedAway('intersect'), 50, 50)).toBe(false);
    });

    it('makes a subtraction empty when it is backmost', () => {
      expect(covers(clippedAway('subtract', true), 50, 50)).toBe(false);
    });

    it('takes nothing from a subtraction in front', () => {
      expect(covers(clippedAway('subtract'), 50, 50)).toBe(true);
    });

    it.each(['union', 'exclude'])('leaves %s with the other operand', (op) => {
      expect(covers(clippedAway(op), 50, 50)).toBe(true);
      expect(covers(clippedAway(op, true), 50, 50)).toBe(true);
    });
  });

  it('follows a clip set on it, undone, and redone', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: 'union' } });
    const inner = scene.add({ kind: 'group', layer: 'main', parent: group, pose: box(0, 0, 50, 100), data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: box(0, 0), data: { shape: 'rect' } });
    const overhang = () => covers(pathOf(scene, group), 75, 50);
    expect(overhang()).toBe(true);
    scene.setClip(inner, 'outline');
    expect(overhang()).toBe(false);
    scene.undo();
    expect(overhang()).toBe(true);
    scene.redo();
    expect(overhang()).toBe(false);
  });
});

describe('picking through a caller\'s getPose that answers the painted poses', () => {
  const sources = (scene: Scene<Data, 'main', RectPose>) => {
    const painted = scenePaintedPoseOf(scene);
    return [
      scenePickSource(scene as never),
      scenePickSource(scene as never, { getPose: (id: string) => painted(scene.get(id as NodeId)!) }),
    ];
  };
  const coverage = (scene: Scene<Data, 'main', RectPose>, id: NodeId, points: readonly [number, number][]) =>
    sources(scene).map((src) => {
      const node = scene.get(id)! as never;
      const p = src.derivedPathOf?.(node, src.poseOf(node)) ?? null;
      return points.map(([x, y]) => covers(p, x, y));
    });

  it('keeps a group operand\'s children in the boolean result', () => {
    for (const composition of [undefined, RECT_POSE_COMPOSITION]) {
      const { scene, group } = makeScene('union', composition);
      const [plain, posed] = coverage(scene, group, [[25, 25], [75, 75], [175, 75], [225, 125], [500, 500]]);
      expect(plain).toEqual([true, true, true, true, false]);
      expect(posed).toEqual(plain);
    }
  });

  it('turns a dependency\'s override path by its pose', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: box(0, 0, 0, 0), data: { boolean: 'union' } });
    const turned = scene.add({
      kind: 'mark', layer: 'main', parent: group, pose: { ...box(100, 0, 100, 20), rotation: Math.PI / 2 }, data: { shape: 'rect' },
    });
    // The left half of its box, drawn in its unturned box.
    scene.overrides.set(turned, { path: { kind: 'rect', x: 100, y: 0, width: 50, height: 20 } });
    const points: [number, number][] = [];
    for (let x = 60; x <= 240; x += 10) for (let y = -60; y <= 80; y += 10) points.push([x, y]);
    const [plain, posed] = coverage(scene, group, points);
    expect(plain.some(Boolean)).toBe(true);
    expect(posed).toEqual(plain);
  });
});

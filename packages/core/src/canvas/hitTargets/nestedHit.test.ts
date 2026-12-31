import { describe, it, expect } from 'vitest';
import { createNestedHitTester } from './nestedHit';
import { composeRectPose, RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { PathBuilder } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';
import { createScene } from 'core/scene/scene';
import { asNodeId, type AddNodeSpec, type RectPose } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { pickWalk, scenePickSource } from 'canvas/picking/pickWalk';
import { scenePointQuery } from 'canvas/SceneCanvas/scenePointQuery';
import { circle, CIRCLE_POSE_DESCRIPTOR, type CirclePose } from 'core/geometry/circlePose.fixture';

interface Node {
  id: string;
  parent: string | null;
  pose: { x: number; y: number; width: number; height: number };
  isGroup?: boolean;
}

// g1 (root group) at world (40,40,230,150)
//   a    (leaf) local (10,10,60,50)   → world (50,50,60,50)
//   g2   (subgroup) local (85,45,130,90) → world (125,85,130,90)
//     b1 (leaf) local (8,8,50,35)     → world (133,93,50,35)
const NODES: Node[] = [
  { id: 'g1', parent: null, pose: { x: 40, y: 40, width: 230, height: 150 }, isGroup: true },
  { id: 'a',  parent: 'g1', pose: { x: 10, y: 10, width: 60, height: 50 } },
  { id: 'g2', parent: 'g1', pose: { x: 85, y: 45, width: 130, height: 90 }, isGroup: true },
  { id: 'b1', parent: 'g2', pose: { x: 8, y: 8, width: 50, height: 35 } },
];

const adapter = {
  getNode: (id: string) => NODES.find((n) => n.id === id),
  getNodes: () => NODES,
  getPose: (id: string) => NODES.find((n) => n.id === id)!.pose,
  getParent: (id: string) => NODES.find((n) => n.id === id)?.parent ?? null,
};

const tester = createNestedHitTester(adapter, {
  composePose: composeRectPose,
  isGroup: (_id, obj) => obj?.isGroup === true,
});

describe('createNestedHitTester', () => {
  it('pickOutermost returns outermost ancestor for a leaf hit', () => {
    expect(tester.pickOutermost({ x: 60, y: 60 })).toBe('g1'); // hits leaf 'a', resolves to g1
    expect(tester.pickOutermost({ x: 140, y: 100 })).toBe('g1'); // hits b1 → g1 (outermost)
  });

  it('pickOutermost returns null on empty space', () => {
    expect(tester.pickOutermost({ x: 0, y: 0 })).toBeNull();
    expect(tester.pickOutermost({ x: 500, y: 500 })).toBeNull();
  });

  it('pickOutermost skips group bodies (no leaf under cursor → null)', () => {
    // (45,45) is inside g1 but not inside any leaf — should miss.
    expect(tester.pickOutermost({ x: 45, y: 45 })).toBeNull();
  });

  it('pickBest without alt matches pickOutermost (outermost)', () => {
    expect(tester.pickBest({ x: 140, y: 100 }, false, [])).toBe('g1');
    expect(tester.pickBest({ x: 140, y: 100 }, false, ['g2'])).toBe('g1');
  });

  it('pickBest with alt + empty selection drills to leaf', () => {
    expect(tester.pickBest({ x: 140, y: 100 }, true, [])).toBe('b1');
    expect(tester.pickBest({ x: 60, y: 60 }, true, [])).toBe('a');
  });

  it('pickBest with alt steps one level deeper than deepest selected ancestor', () => {
    // chain over b1 is [g1, g2, b1]. With g1 selected → step to g2.
    expect(tester.pickBest({ x: 140, y: 100 }, true, ['g1'])).toBe('g2');
    // With g2 selected → step to b1.
    expect(tester.pickBest({ x: 140, y: 100 }, true, ['g2'])).toBe('b1');
    // With b1 selected (already deepest) → stay at b1.
    expect(tester.pickBest({ x: 140, y: 100 }, true, ['b1'])).toBe('b1');
  });

  it('pickBest returns null on empty space', () => {
    expect(tester.pickBest({ x: 0, y: 0 }, false, [])).toBeNull();
    expect(tester.pickBest({ x: 0, y: 0 }, true, ['g1'])).toBeNull();
  });

  it('uses the supplied pose descriptor for non-rect poses', () => {
    const cnodes = [
      { id: 'c', parent: null, pose: circle(100, 100, 20) },
    ];
    const t = createNestedHitTester(
      {
        getNode: (id) => cnodes.find((n) => n.id === id),
        getNodes: () => cnodes,
        getPose: (id) => cnodes.find((n) => n.id === id)!.pose,
        getParent: () => null,
      },
      {
        composePose: (_parent: CirclePose, child: CirclePose) => child,
        poseDescriptor: CIRCLE_POSE_DESCRIPTOR,
      },
    );
    expect(t.pickOutermost({ x: 100, y: 100 })).toBe('c');
    expect(t.pickOutermost({ x: 150, y: 100 })).toBeNull();
  });

  it('passes over a node marked pickable: false to the one behind it', () => {
    const nodes = [
      { id: 'box', parent: null, pose: { x: 0, y: 0, width: 100, height: 100 } },
      { id: 'label', parent: 'box', pose: { x: 10, y: 10, width: 50, height: 20 }, pickable: false },
    ];
    const t = createNestedHitTester(
      {
        getNode: (id) => nodes.find((n) => n.id === id),
        getNodes: () => nodes,
        getPose: (id) => nodes.find((n) => n.id === id)!.pose,
        getParent: (id) => nodes.find((n) => n.id === id)?.parent ?? null,
      },
      { composePose: composeRectPose },
    );
    expect(t.pickBest({ x: 20, y: 15 }, true, ['box'])).toBe('box');
    expect(t.pickOutermost({ x: 20, y: 15 })).toBe('box');
  });

  it('stops the ancestor climb at a parent cycle', () => {
    const parents: Record<string, string> = { a: 'b', b: 'a' };
    const pose = { x: 0, y: 0, width: 10, height: 10 };
    const t = createNestedHitTester(
      {
        getNode: (id) => ({ id }),
        getNodes: () => [{ id: 'a' }],
        getPose: () => pose,
        getParent: (id) => parents[id] ?? null,
      },
      { composePose: (_parent, child) => child },
    );
    expect(t.pickBest({ x: 5, y: 5 }, true, [])).toBe('a');
    expect(t.pickOutermost({ x: 5, y: 5 })).toBe('b');
  });
  describe('gates', () => {
    type Flagged = Node & { hidden?: boolean; locked?: boolean; page?: object; pageRun?: object; layer: string };
    const box = (x: number, y: number, w = 100, h = 100) => ({ x, y, width: w, height: h });
    const testerOver = (nodes: Flagged[]) => createNestedHitTester(
      {
        getNode: (id) => nodes.find((n) => n.id === id),
        getNodes: () => nodes,
        getPose: (id) => nodes.find((n) => n.id === id)!.pose,
        getParent: (id) => nodes.find((n) => n.id === id)?.parent ?? null,
      },
      { composePose: composeRectPose, isGroup: (_id, obj) => obj?.isGroup === true },
    );

    it('passes over a hidden or locked node, or one under a hidden or locked group, to the one behind it', () => {
      for (const flag of [{ hidden: true }, { locked: true }]) {
        const own = testerOver([
          { id: 'under', parent: null, layer: 'a', pose: box(0, 0) },
          { id: 'over', parent: null, layer: 'a', pose: box(0, 0), ...flag },
        ]);
        expect(own.pickOutermost({ x: 5, y: 5 })).toBe('under');
        const held = testerOver([
          { id: 'under', parent: null, layer: 'a', pose: box(0, 0) },
          { id: 'g', parent: null, layer: 'a', pose: box(0, 0), isGroup: true, ...flag },
          { id: 'over', parent: 'g', layer: 'a', pose: box(0, 0) },
        ]);
        expect(held.pickOutermost({ x: 5, y: 5 })).toBe('under');
        expect(held.pickBest({ x: 5, y: 5 }, true, [])).toBe('under');
      }
    });

    it('answers the outermost content on a page, never the page or the page run', () => {
      const t = testerOver([
        { id: 'run', parent: null, layer: 'a', pose: box(0, 0, 500, 500), pageRun: {} },
        { id: 'page', parent: 'run', layer: 'a', pose: box(0, 0, 200, 200), page: {} },
        { id: 'g', parent: 'page', layer: 'a', pose: box(0, 0), isGroup: true },
        { id: 'leaf', parent: 'g', layer: 'a', pose: box(0, 0, 10, 10) },
      ]);
      expect(t.pickOutermost({ x: 5, y: 5 })).toBe('g');
      expect(t.pickBest({ x: 5, y: 5 }, false, [])).toBe('g');
      expect(t.pickBest({ x: 5, y: 5 }, true, ['g'])).toBe('leaf');
      expect(t.pickOutermost({ x: 150, y: 150 })).toBeNull();
    });

    it('climbs the hierarchy the adapter gives, for nodes that carry no parent field', () => {
      for (const flag of [{ hidden: true }, { locked: true }]) {
        const nodes: { id: string; layer: string; pose: ReturnType<typeof box>; isGroup?: boolean; hidden?: boolean; locked?: boolean }[] = [
          { id: 'under', layer: 'a', pose: box(0, 0) },
          { id: 'g', layer: 'a', pose: box(0, 0), isGroup: true, ...flag },
          { id: 'over', layer: 'a', pose: box(0, 0) },
        ];
        const parents: Record<string, string> = { over: 'g' };
        const t = createNestedHitTester(
          {
            getNode: (id) => nodes.find((n) => n.id === id),
            getNodes: () => nodes,
            getPose: (id) => nodes.find((n) => n.id === id)!.pose,
            getParent: (id) => parents[id] ?? null,
          },
          { composePose: (_parent, child) => child, isGroup: (_id, obj) => obj?.isGroup === true },
        );
        expect(t.pickOutermost({ x: 5, y: 5 })).toBe('under');
        expect(t.pickBest({ x: 5, y: 5 }, true, [])).toBe('under');
      }
    });

    describe('with layers', () => {
      const over = (layers: { id: string; visible: boolean; locked?: boolean }[], nodes: Flagged[]) => createNestedHitTester(
        {
          getNode: (id) => nodes.find((n) => n.id === id),
          getNodes: () => nodes,
          getPose: (id) => nodes.find((n) => n.id === id)!.pose,
          getParent: (id) => nodes.find((n) => n.id === id)?.parent ?? null,
          getLayers: () => layers,
        },
        { composePose: (_parent, child) => child, isGroup: (_id, obj) => obj?.isGroup === true },
      );

      it('passes over a node on a hidden or locked layer', () => {
        for (const top of [{ id: 'top', visible: false }, { id: 'top', visible: true, locked: true }]) {
          const t = over([{ id: 'base', visible: true }, top], [
            { id: 'under', parent: null, layer: 'base', pose: box(0, 0) },
            { id: 'over', parent: null, layer: 'top', pose: box(0, 0) },
          ]);
          expect(t.pickOutermost({ x: 5, y: 5 })).toBe('under');
          expect(t.pickBest({ x: 5, y: 5 }, true, [])).toBe('under');
        }
      });

      it('skips a container on a hidden layer when its child is visible', () => {
        const t = over([{ id: 'base', visible: true }, { id: 'top', visible: false }], [
          { id: 'g', parent: null, layer: 'top', pose: box(0, 0), isGroup: true },
          { id: 'leaf', parent: 'g', layer: 'base', pose: box(0, 0) },
        ]);
        expect(t.pickOutermost({ x: 5, y: 5 })).toBe('leaf');
        expect(t.pickBest({ x: 5, y: 5 }, true, ['g'])).toBe('leaf');
      });
    });

    it('leaves an unpickable container out of the chain, its contents still picked', () => {
      const t = testerOver([
        { id: 'outer', parent: null, layer: 'a', pose: box(0, 0), isGroup: true },
        { id: 'middle', parent: 'outer', layer: 'a', pose: box(0, 0), isGroup: true, pickable: false } as Flagged,
        { id: 'leaf', parent: 'middle', layer: 'a', pose: box(0, 0) },
      ]);
      expect(t.pickOutermost({ x: 5, y: 5 })).toBe('outer');
      expect(t.pickBest({ x: 5, y: 5 }, true, ['outer'])).toBe('leaf');
      const bare = testerOver([
        { id: 'outer', parent: null, layer: 'a', pose: box(0, 0), isGroup: true, pickable: false } as Flagged,
        { id: 'leaf', parent: 'outer', layer: 'a', pose: box(0, 0) },
      ]);
      expect(bare.pickOutermost({ x: 5, y: 5 })).toBe('leaf');
      expect(bare.pickBest({ x: 5, y: 5 }, false, [])).toBe('leaf');
    });
  });
});

describe('picking a drawn subtree', () => {
  it.each([
    ['envelopes', 'leaf', 16, 5],
    ['hidden parent layers', 'visible-child', 45, 5],
    ['derived strokes', 'line', 83, 15],
    ['turned boxes', 'turned', 119, 18],
    ['child copies', 'copied', 163, 5],
    ['annotation layers', 'under-note', 185, 5],
    ['ancestor clips', 'under-clip', 229, 5],
  ] as const)('matches the scene point picker for %s', (_rule, want, x, y) => {
    const scene = pickingScene();
    const t = createNestedHitTester({
      getNode: (id) => scene.get(asNodeId(id)),
      getNodes: () => [...scene.renderOrderNodes()],
      getPose: (id) => scene.get(asNodeId(id))!.pose,
      getParent: (id) => scene.get(asNodeId(id))?.parent ?? null,
      getLayers: () => scene.layers,
    }, { composePose: RIGID_POSE_COMPOSITION.compose, isGroup: (_id, node) => node?.kind === 'group' });
    const reference = scenePickSource(scene);
    const query = scenePointQuery(AUTO_POSE_DESCRIPTOR, true, 0);
    const point = { x, y };
    const hit = pickWalk(reference, { ...query(x, y, { x: 1, y: 1 }), includeGroups: false }).at(-1) ?? null;
    expect(hit).toBe(want);
    expect(t.pickBest(point, true, [])).toBe(hit);
    if (want === 'visible-child') expect(t.pickOutermost(point)).toBe(hit);
  });
});

function pickingScene() {
  const scene = createScene<unknown, 'base' | 'hidden' | 'note', RectPose>({
    systemLayers: [{ id: 'hidden', visible: false }, { id: 'base' }, { id: 'note', annotation: true }],
    composition: RIGID_POSE_COMPOSITION,
  });
  const mark = (id: string, x: number, width = 10, parent?: NodeId) => scene.add({
    kind: 'mark', id: asNodeId(id), layer: 'base', pose: { x, y: 0, width, height: 10 },
    data: { shape: 'rect', fill: { paint: solid('#ff0000') } }, ...(parent === undefined ? {} : { parent }),
  });
  const group = (id: string, x: number, fields: Partial<AddNodeSpec<unknown, 'base' | 'hidden' | 'note', RectPose>> = {}) =>
    scene.add({ kind: 'group', id: asNodeId(id), layer: 'base', pose: { x, y: 0, width: 10, height: 10 }, data: null, ...fields });
  const envelope = group('envelope', 100, { dependsOn: 'children', derivePose: () => null });
  const leaf = mark('leaf', 11, 10, envelope);
  const hidden = group('hidden', 40, { layer: 'hidden' });
  mark('visible-child', 0, 10, hidden);
  scene.add({
    kind: 'mark', id: asNodeId('line'), layer: 'base', pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { stroke: { paint: solid('#ff0000'), width: 4 } }, dependsOn: [leaf],
    derivePath: () => new PathBuilder().setOpenFill('none').moveTo(70, 14).lineTo(95, 14).build(),
  });
  const turned = mark('turned', 100, 40);
  scene.setPose(turned, { ...scene.get(turned)!.pose, rotation: Math.PI / 2 });
  const copies = group('copies', 140, { copiesFromPose: () => [[1, 0, 0, 1, 20, 0]] });
  mark('copied', 0, 10, copies);
  mark('under-note', 180);
  scene.add({ kind: 'mark', id: asNodeId('annotation'), layer: 'note', pose: { x: 180, y: 0, width: 10, height: 10 }, data: { shape: 'rect', fill: { paint: solid('#ff0000') } } });
  mark('under-clip', 225);
  const clipped = group('clipped', 210, { clip: 'outline' });
  mark('over-clip', 15, 10, clipped);
  return scene;
}

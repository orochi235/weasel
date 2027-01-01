import { sceneClipOf } from '../nodeDraw/sceneOutlineClip';
/**
 * The pick index rebuilds when anything it boxed from can have changed, and
 * not otherwise.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { rectRegion } from 'core/geometry/regionHit';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { createScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import { rectPath, translate } from '@weasel-js/geom';
import { applyOpsTo, createSetPoseOp } from 'core/ops';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { registerNodeShape } from 'canvas/shapeTrait/NodeShape';
import { pickWalk, scenePickSource, type PickQuery } from 'canvas/picking/pickWalk';
import { pointPick, regionPick } from './pickIndexFixture';
import { indexedCopies, pickIndexBuildCount } from './scenePickIndex';
import { addOutsideSource, noteOutsideRead } from 'core/scene/derived/outsideReads';
import type { AnyScene } from 'core/scene/anyScene';

type Box = { x: number; y: number; width: number; height: number };
const A = asNodeId('a');

function sceneWith(pose: Box, extra: Record<string, unknown> = {}, composed = false): AnyScene {
  const scene = createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'main' }],
    ...(composed ? { composition: RIGID_POSE_COMPOSITION as never } : {}),
  });
  scene.add({ id: A, kind: 'mark', layer: 'main', pose, data: null, ...extra } as never);
  return scene as AnyScene;
}

/** The indexed walk, twice so the second reads a built index, must agree with the full one. */
function pick(scene: AnyScene, q: PickQuery<unknown>, d: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR): string[] {
  const want = pickWalk(scenePickSource(scene), q);
  for (let i = 0; i < 2; i++) expect(pickWalk(scenePickSource(scene, { index: { descriptor: d } }), q)).toEqual(want);
  return want;
}

const indexed = (scene: AnyScene, q: PickQuery<unknown>) =>
  pickWalk(scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } }), q);

const at = (x: number, y: number) => pointPick(AUTO_POSE_DESCRIPTOR, x, y, { x: 1, y: 1 });

let drops: (() => void)[] = [];
afterEach(() => {
  for (const drop of drops) drop();
  drops = [];
});

it('passes an absent path to an ordinary custom outline clip and an empty result to a derivation', () => {
  const seen: Array<unknown> = [];
  drops.push(registerNodeShape<{ custom?: boolean }, Box>({
    id: 'test:container-outline', matches: (node) => node.data?.custom === true, paint: () => [],
    silhouette: (_node, _pose, ctx) => {
      seen.push(ctx?.derivedPath);
      return ctx?.derivedPath === undefined ? rectPath(0, 0, 10, 10) : null;
    },
  }, { priority: 'high' }));
  const scene = sceneWith({ x: 0, y: 0, width: 30, height: 30 }, { kind: 'group', clip: 'outline', data: { custom: true } });
  const child = asNodeId('child');
  scene.add({ id: child, parent: A, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 30, height: 30 }, data: null });
  const group = scene.get(A)!;
  const clip = sceneClipOf(scene);
  expect(clip(group, group.pose)).toEqual(rectPath(0, 0, 10, 10));
  expect(pick(scene, at(4, 4))).toContain(child);
  expect(pick(scene, at(18, 18))).not.toContain(child);
  expect(pick(scene, regionPick(rectRegion({ x: 16, y: 16, width: 2, height: 2 }), 'intersect', AUTO_POSE_DESCRIPTOR))).not.toContain(child);
  expect(new Set(seen)).toEqual(new Set([undefined]));

  const derivedId = scene.add({
    kind: 'group', layer: 'main', pose: group.pose, clip: 'outline',
    dependsOn: [child], derivePath: () => null, data: { custom: true },
  });
  const derived = scene.get(derivedId)!;
  expect(scenePickSource(scene).derivedPathOf?.(derived as never)).toBeNull();
  clip(derived, derived.pose);
  expect(seen.at(-1)).toBeNull();
});

describe('a silhouette past the pose box', () => {
  // A block standing 20 off its footprint, its lid drawn up and to the right, as an oblique map draws a raised cell.
  const raised = (over: Record<string, unknown> = {}) => registerNodeShape<{ block: boolean }, Box>({
    id: 'test:block', matches: (n) => (n.data as { block?: boolean } | null)?.block === true, paint: () => [],
    silhouette: (_n, p) => ({ kind: 'rect', x: p.x, y: p.y - 20, width: p.width + 10, height: p.height + 20 }), ...over,
  });
  const block = (extra: Record<string, unknown> = {}) => sceneWith({ x: 0, y: 100, width: 40, height: 40 }, { data: { block: true }, ...extra });

  it('keeps a painter with undeclared overflow pickable at an intermediate scale', () => {
    drops.push(raised({
      silhouetteKey: (_n: unknown, ctx?: { scale?: number }) => ctx?.scale === 3 ? 1 : 0,
      silhouette: (_n: unknown, p: Box, ctx?: { scale?: number }) => rectPath(
        p.x, p.y, ctx?.scale === 3 ? p.width + 100 : p.width, p.height,
      ),
    }));
    const scene = block();
    expect(pick(scene, pointPick(AUTO_POSE_DESCRIPTOR, 100, 110, { x: 3, y: 3 }))).toEqual(['a']);
  });

  it('is picked where only the silhouette reaches, with no overflowBounds declared', () => {
    drops.push(raised());
    const scene = block();
    expect(pick(scene, at(20, 85))).toEqual(['a']);
    expect(pick(scene, at(47, 110))).toEqual(['a']);
    expect(pick(scene, at(20, 70))).toEqual([]);
    expect(pick(scene, regionPick(rectRegion({ x: 5, y: 82, width: 10, height: 5 }), 'intersect', AUTO_POSE_DESCRIPTOR))).toEqual(['a']);
  });

  it('is picked over the node its lid covers', () => {
    drops.push(raised());
    const scene = block();
    scene.add({ id: asNodeId('behind'), kind: 'mark', layer: 'main', pose: { x: 0, y: 60, width: 40, height: 40 }, data: null } as never);
    scene.reorder(asNodeId('behind'), 0);
    expect(pick(scene, at(20, 85)).at(-1)).toBe('a');
    expect(pick(scene, at(20, 70))).toEqual(['behind']);
  });

  it("follows the pose's rotation", () => {
    drops.push(raised());
    // Turned half around its center (20, 120), the lid reaches down and to the left.
    const scene = block({ pose: { x: 0, y: 100, width: 40, height: 40, rotation: Math.PI } });
    expect(pick(scene, at(20, 155))).toEqual(['a']);
    expect(pick(scene, at(20, 85))).toEqual([]);
  });

  it('is left to the pose box where the painter says it holds it', () => {
    drops.push(raised({ overflowBounds: () => null }));
    expect(pick(block(), at(20, 85))).toEqual([]);
  });
});

describe('scenePickIndex freshness', () => {
  it('follows a pose op', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    expect(pick(scene, at(10, 10))).toEqual(['a']);
    applyOpsTo(scene, [createSetPoseOp({ id: A, from: scene.get(A)!.pose, to: { x: 500, y: 500, width: 20, height: 20 } })]);
    expect(pick(scene, at(510, 510))).toEqual(['a']);
    expect(pick(scene, at(10, 10))).toEqual([]);
  });

  it('follows an override write once committed', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    expect(pick(scene, at(10, 10))).toEqual(['a']);
    scene.overrides.set(A, { pose: { x: 300, y: 0, width: 20, height: 20 } });
    scene.overrides.commit();
    expect(pick(scene, at(310, 10))).toEqual(['a']);
    expect(pick(scene, at(10, 10))).toEqual([]);
  });

  it('boxes the stroke outside a flipped rectangle under a stretch', () => {
    const pose = { x: 10, y: 0, width: -20, height: 20, transform: [2, 0, 0, 1] };
    const scene = sceneWith(pose, { data: { stroke: { paint: { color: '#000' }, width: 10 } } });
    expect(pick(scene, at(28, 10))).toEqual(['a']);
  });

  it('boxes the stroke a data override shows, as the full walk meets it', () => {
    const stroke = (width: number) => ({ paint: { color: '#000' }, width });
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 }, { data: { path: rectPath(0, 0, 20, 20), stroke: stroke(2) } });
    expect(pick(scene, at(28, 10))).toEqual([]);
    scene.overrides.set(A, { data: (d) => ({ ...(d as object), stroke: stroke(40) }) });
    expect(pick(scene, at(28, 10))).toEqual(['a']);
  });

  it('follows a data change that moves the bounds a descriptor reads through forNode', () => {
    // The pose is a fixed anchor; the node's data says how far the shape reaches from it.
    const d: PoseDescriptor<unknown> = {
      ...AUTO_POSE_DESCRIPTOR,
      forNode: (node) => {
        const reach = ((node as { data?: { reach?: number } }).data?.reach) ?? 0;
        return { ...AUTO_POSE_DESCRIPTOR, getBounds: (p) => {
          const b = p as Box;
          return { x: b.x, y: b.y, width: b.width + reach, height: b.height };
        } };
      },
    };
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 }, { data: { reach: 0 } });
    // `centers` decides on the descriptor's box alone; `intersect` would go on to the painted outline.
    const reaches = regionPick(rectRegion({ x: 205, y: 5, width: 10, height: 10 }), 'centers', d);
    expect(pick(scene, reaches, d)).toEqual([]);
    scene.update(A, { data: { reach: 400 } });
    expect(pick(scene, reaches, d)).toEqual(['a']);
    scene.update(A, { data: { reach: 0 } });
    expect(pick(scene, reaches, d)).toEqual([]);
  });

  it('follows a reparent under a translated container when poses compose', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 }, {}, true);
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose: { x: 400, y: 0, width: 0, height: 0 }, data: null, clipFromPose: () => null } as never);
    expect(pick(scene, at(10, 10))).toEqual(['a']);
    scene.move(A, asNodeId('g'));
    expect(pick(scene, at(410, 10))).toEqual(['a']);
    expect(pick(scene, at(10, 10))).toEqual([]);
  });

  it('follows a painter registration that widens a node\'s ink', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 }, { data: { fat: true } });
    expect(pick(scene, at(60, 10))).toEqual([]);
    drops.push(registerNodeShape({
      id: 'test:fat',
      matches: (n) => (n.data as { fat?: boolean } | null)?.fat === true,
      paint: () => [],
      ink: () => ({ filled: true, outset: 50, inset: 0 }),
    }, { priority: 'high' }));
    expect(pick(scene, at(60, 10))).toEqual(['a']);
    drops.pop()!();
    expect(pick(scene, at(60, 10))).toEqual([]);
  });

  it('follows an outside source landing under a derived path, as a face landing reshapes text', () => {
    // The derivation reads something outside the scene, as text set as a path reads glyph outlines.
    let reach = 20, landed = 0;
    drops.push(addOutsideSource(() => landed));
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    scene.add({
      id: asNodeId('d'), kind: 'mark', layer: 'main', pose: { x: 0, y: 100, width: 0, height: 0 }, data: { fill: { paint: { color: '#000' } } },
      dependsOn: [A],
      derivePath: () => {
        noteOutsideRead();
        return rectPath(0, 100, reach, 20);
      },
    } as never);
    expect(pick(scene, at(300, 110))).toEqual([]);
    reach = 400;
    landed++;
    expect(pick(scene, at(300, 110))).toEqual(['d']);
  });

  it('follows a painter registration and an outside source after the index is built', () => {
    let landed = 0;
    drops.push(addOutsideSource(() => landed));
    let reach = 20;
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 }, { data: { fat: true } });
    scene.add({
      id: asNodeId('d'), kind: 'mark', layer: 'main', pose: { x: 0, y: 100, width: 0, height: 0 }, data: { fill: { paint: { color: '#000' } } },
      dependsOn: [A],
      derivePath: () => {
        noteOutsideRead();
        return rectPath(0, 100, reach, 20);
      },
    } as never);
    indexed(scene, at(60, 10));
    const built = pickIndexBuildCount();
    indexed(scene, at(60, 10));
    expect(pickIndexBuildCount()).toBe(built + 1);
    drops.push(registerNodeShape({
      id: 'test:fat',
      matches: (n) => (n.data as { fat?: boolean } | null)?.fat === true,
      paint: () => [],
      ink: () => ({ filled: true, outset: 50, inset: 0 }),
    }, { priority: 'high' }));
    expect(indexed(scene, at(60, 10))).toEqual(['a']);
    reach = 400;
    landed++;
    expect(indexed(scene, at(300, 110))).toEqual(['d']);
  });

  it('neither a still scene nor an edit to it rebuilds', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    pick(scene, at(10, 10));
    const before = pickIndexBuildCount();
    for (let i = 0; i < 10; i++) pick(scene, at(i * 3, 10));
    expect(pickIndexBuildCount()).toBe(before);
    scene.setPose(A, { x: 50, y: 0, width: 20, height: 20 });
    expect(pick(scene, at(60, 10))).toEqual(['a']);
    expect(pick(scene, at(10, 10))).toEqual([]);
    expect(pickIndexBuildCount()).toBe(before);
  });

  it('builds again, once the scene holds still, after a change it is not told the nodes of', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    pick(scene, at(10, 10));
    const before = pickIndexBuildCount();
    scene.registerOp<null>('app:noop', { apply: () => {}, revert: () => {} });
    scene.recordOp({ kind: 'app:noop', payload: null });
    expect(indexed(scene, at(10, 10))).toEqual(['a']);
    expect(pickIndexBuildCount()).toBe(before);
    expect(indexed(scene, at(10, 10))).toEqual(['a']);
    expect(pickIndexBuildCount()).toBe(before + 1);
  });

  it('the first pick after a change walks, and the next one in a still scene builds', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const before = pickIndexBuildCount();
    expect(indexed(scene, at(10, 10))).toEqual(['a']);
    expect(pickIndexBuildCount()).toBe(before);
    expect(indexed(scene, at(10, 10))).toEqual(['a']);
    expect(pickIndexBuildCount()).toBe(before + 1);
    scene.setPose(A, { x: 100, y: 0, width: 20, height: 20 });
    expect(indexed(scene, at(110, 10))).toEqual(['a']);
    expect(pickIndexBuildCount()).toBe(before + 1);
  });

  it('a pick after every change never builds', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const before = pickIndexBuildCount();
    for (let i = 0; i < 20; i++) {
      scene.setPose(A, { x: i * 10, y: 0, width: 20, height: 20 });
      expect(indexed(scene, at(i * 10 + 5, 5))).toEqual(['a']);
      scene.overrides.set(A, { alpha: 1 });
      scene.overrides.commit();
      expect(indexed(scene, at(i * 10 + 5, 5))).toEqual(['a']);
    }
    expect(pickIndexBuildCount()).toBe(before);
  });

  it('stops counting a copying group once it is deleted, and counts it again on undo', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const g = asNodeId('g');
    scene.add({ id: g, kind: 'group', layer: 'main', pose: { x: 200, y: 0, width: 20, height: 20 }, data: null, copiesFromPose: () => [translate(100, 0)] } as never);
    pick(scene, at(10, 10));
    expect(indexedCopies(scene, AUTO_POSE_DESCRIPTOR)).toBe(true);
    const before = pickIndexBuildCount();
    scene.remove(g);
    expect(pick(scene, at(10, 10))).toEqual(['a']);
    expect(indexedCopies(scene, AUTO_POSE_DESCRIPTOR)).toBe(false);
    scene.history.undo();
    pick(scene, at(10, 10));
    expect(indexedCopies(scene, AUTO_POSE_DESCRIPTOR)).toBe(true);
    expect(pickIndexBuildCount()).toBe(before);
  });

  it('forgets a copying group removed by a change it is not told the nodes of, once it builds again', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const g = asNodeId('g');
    scene.add({ id: g, kind: 'group', layer: 'main', pose: { x: 200, y: 0, width: 20, height: 20 }, data: null, copiesFromPose: () => [translate(100, 0)] } as never);
    pick(scene, at(10, 10));
    expect(indexedCopies(scene, AUTO_POSE_DESCRIPTOR)).toBe(true);
    const before = pickIndexBuildCount();
    scene.remove(g);
    scene.registerOp<null>('app:noop', { apply: () => {}, revert: () => {} });
    scene.recordOp({ kind: 'app:noop', payload: null });
    pick(scene, at(10, 10));
    expect(pickIndexBuildCount()).toBe(before + 1);
    expect(indexedCopies(scene, AUTO_POSE_DESCRIPTOR)).toBe(false);
  });

  it('a source with a custom getPose gets no candidates', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const src = scenePickSource(scene, {
      getPose: (id) => scene.get(asNodeId(id))!.pose,
      index: { descriptor: AUTO_POSE_DESCRIPTOR },
    });
    expect(src.candidates).toBeUndefined();
  });

  it('a query with no broad box walks everything', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 20, height: 20 });
    const src = scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } });
    expect(src.candidates!(() => undefined)).toBeNull();
    const { broad: _, ...bare } = at(10, 10);
    expect(pickWalk(src, bare)).toEqual(['a']);
  });

  it('reads candidates out in render order, and walks once they pass half the scene', () => {
    const scene = createScene<unknown, string, unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] }) as AnyScene;
    // Render order runs against the grid's reading order, so a sort by position would be wrong.
    for (let i = 99; i >= 0; i--) {
      const pose = { x: (i % 10) * 30, y: Math.floor(i / 10) * 30, width: 20, height: 20 };
      scene.add({ id: asNodeId(`n${i}`), kind: 'mark', layer: 'main', pose, data: null } as never);
    }
    const src = scenePickSource(scene, { index: { descriptor: AUTO_POSE_DESCRIPTOR } });
    const ids = (box: Box) => {
      const broadFor = () => ({ box });
      src.candidates!(broadFor);
      return src.candidates!(broadFor)?.map((n) => n.id) ?? null;
    };
    const rank = (id: string) => [...scene.renderOrder()].indexOf(asNodeId(id));
    const byRank = (got: string[] | null) => [...got!].sort((a, b) => rank(a) - rank(b));
    const two = ids({ x: 0, y: 0, width: 40, height: 10 });
    expect(two).toEqual(['n1', 'n0']);
    const forty = ids({ x: 0, y: 0, width: 300, height: 100 });
    expect(forty).toHaveLength(40);
    expect(forty).toEqual(byRank(forty));
    expect(ids({ x: 0, y: 0, width: 300, height: 130 })).toHaveLength(50);
    expect(ids({ x: 0, y: 0, width: 300, height: 160 })).toBeNull();
  });
});

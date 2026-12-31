/**
 * The differential test: every reader of a scene is held to what the painter draws of it, over generated scenes
 * with every feature that decides what is drawn. The painter itself is held to a model of the rules. Ghosts are in
 * `drawnGhosts.pbt.test.ts`; `export`, `svg`, `minimap`, `symmetry` and `kernel3d` hold their own readers.
 *
 * Where a reader differs on purpose, the test says so by name and counts how often that decided an answer. Where it
 * differs by mistake, the feature is taken out of that reader's scenes and `drawnDefects.test.ts` holds an
 * expected failure with the defect's number.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { boundsOfPath, type Path, type Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import type { RectPose } from 'core/scene/types';
import { ContentLevels } from '../bounds/contentLevels';
import { ownClipOf } from '../nodeDraw/ownClip';
import { AUTO_POSE_DESCRIPTOR as descriptor } from 'core/geometry/autoPoseDescriptor';
import { rectRegion } from 'core/geometry/regionHit';
import { DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF } from 'core/scene/nodeFields/drawnParts';
import { shownGateSource } from 'core/scene/nodeState/nodeAsShown';
import { nodeGates } from 'core/scene/nodeState/nodeGates';
import type { NodeId } from '@weasel-js/routing';
import type { AnyScene } from 'core/scene/anyScene';
import { worldPoses } from 'interactions/actions/transforms/poseFrame';
import { tally } from 'interactions/actions/pbtScene.fixture';
import { sceneContentBounds } from '../bounds/contentBounds';
import { drawnBoundsScene } from '../nodeDraw/derivedPath';
import { drawnAabbOf, contentBoxes, type DrawnBoundsScene } from '../bounds/drawnBounds';
import { createLodState, type LodState } from '../lod/lodState';
import { defaultDrawOne, defaultPaintBounds } from '../nodeDraw/defaultDrawOne';
import { modelLocked, nodeIdOf, runs, timeoutFor } from './pbt.fixture';
import { rungsNow } from '../lod/rungsNow';
import { pickWalk, scenePickSource, type PickQuery, type PickSource } from '../picking/pickWalk';
import { pointPick, regionPick } from '../pickIndex/pickIndexFixture';
import { PRUNE_FROM_NODES } from '../reach/sceneVisibility';
import { createSceneDiff } from '../renderWorker/page/sceneDiff';
import { createSceneMirror, wireOverrides } from '../renderWorker/worker/sceneMirror';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { FEATURES, GRID_SHIFT, buildDrawnScene, dataOf, drawMarked, drawnSceneOptions, drawnSpecFrom, without, type DrawnData, type DrawnScene, type DrawnSpec } from './drawnScene.fixture';
import {
  isOperand, itemsOf, lineOf, meets, modelItems, paintCommands, paintedItems, rounded, seenItems, selfAndAbove, unionOfItems, visibleBox, type DrawnItem,
} from './drawnItems.fixture';

const RUNS = 300;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));
const indexOf = (id: string) => Number(id.slice(1));
const asIds = (is: Iterable<number>): string[] => [...new Set(is)].sort((a, b) => a - b).map(nodeIdOf);

/** Why a pick does not answer with something that is drawn. */
function outOfReach(spec: DrawnSpec, i: number): string | null {
  const n = spec.nodes[i]!;
  if (n.faded) return null;
  if (modelLocked(spec, i)) return 'locked';
  if (n.unpickable) return 'unpickable';
  return spec.layers.find((l) => l.id === n.layer)!.annotation ? 'annotation' : null;
}

/** The ids of `items` a pick should answer with, counting what is drawn and out of reach. */
function reached(spec: DrawnSpec, items: readonly DrawnItem[], seen: ReturnType<typeof tally>): number[] {
  return items.filter((t) => t.alpha > 0).filter((t) => {
    const why = outOfReach(spec, t.i);
    if (why) seen.count(why);
    return why === null;
  }).map((t) => t.i);
}

/** `got` without the operands the raw walk answers, which a press reaches only while their node is entered. */
function withoutOperands(spec: DrawnSpec, got: readonly string[], seen: ReturnType<typeof tally>): string[] {
  return got.filter((id) => {
    const operand = isOperand(spec, indexOf(id));
    if (operand) seen.count('operand');
    return !operand;
  });
}

function expectCounted(seen: ReturnType<typeof tally>, ...what: string[]): void {
  for (const w of what) expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
}

/** Each id once, where it comes last. */
const lastOfEach = (ids: readonly string[]): string[] => ids.filter((id, k) => ids.lastIndexOf(id) === k);

type ViewRungs = NonNullable<PickSource<unknown>['lod']>;

/** What the page works out for a canvas a worker paints, with what `state` says is painted over children: the page can
 *  only take that for the kit's own label. */
const workedOut = (scene: DrawnScene, spec: DrawnSpec, state: LodState): ViewRungs =>
  ({ ...rungsNow(scene, { view: spec.view, dpr: 1 }), paintedOver: state.paintedOver! });

const pick = (scene: DrawnScene, spec: DrawnSpec, q: PickQuery<unknown>, indexed: boolean, lod?: ViewRungs): string[] =>
  pickWalk(scenePickSource(scene as unknown as AnyScene, { camera: spec.view, ...(lod ? { lod } : {}), ...(indexed ? { index: { descriptor } } : {}) }), q);

/** A world point inside the visible part of one of `items`, off every edge a scene can have. */
function pointIn(items: readonly DrawnItem[], at: number, u: number, v: number): [number, number] {
  const boxes = items.map(visibleBox).filter((b) => b !== null);
  const b = boxes.length > 0 ? boxes[at % boxes.length]! : { x: 0, y: 0, width: 200, height: 200 };
  return [Math.floor(b.x + u * b.width) + 0.4, Math.floor(b.y + v * b.height) + 0.4];
}
const unit = fc.double({ min: 0, max: 1, noNaN: true });

describe('the painter', () => {
  it('draws what the rules say, in order, each where its copies and clips put it', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (s) => {
      const model = modelItems(s).map((t) => lineOf(t));
      expect(itemsOf(buildDrawnScene(s), s).map((t) => lineOf(t))).toEqual(model);
      for (const f of FEATURES) if (JSON.stringify(modelItems(without(s, f)).map((t) => lineOf(t))) !== JSON.stringify(model)) seen.count(f);
    }), runs(RUNS));
    expectCounted(seen, ...FEATURES);
  }, timeoutFor(RUNS, 60));

  it('is what a node’s gates say of it, ancestors counted', async () => {
    await fc.assert(fc.property(drawnSpec, (full) => {
      const spec = without(full, 'lod');
      const scene = buildDrawnScene(spec);
      const gates = nodeGates(shownGateSource(scene));
      const drew = new Set(itemsOf(scene, spec).filter((t) => t.part !== 'over').map((t) => t.i));
      spec.nodes.forEach((_n, i) => {
        const parts = gates.parts(nodeIdOf(i));
        expect((parts & DRAWS_SELF) !== 0, `n${i}`).toBe(drew.has(i));
        if ((parts & DRAWS_CHILDREN) === 0) for (const [j, k] of spec.nodes.entries()) if (k.parent === i) expect(gates.parts(nodeIdOf(j))).toBe(DRAWS_NOTHING);
      });
    }), runs(RUNS));
  }, timeoutFor(RUNS, 40));

  it('cut to a view, and pruned by the visibility index, draws what meets it', async () => {
    let cut = 0, kept = 0;
    await fc.assert(fc.property(drawnSpec, (spec) => {
      const scene = buildDrawnScene(spec);
      // Enough nodes for the index to answer, none of them near the view.
      const pad = { ...spec.nodes[0]!, badge: false, bare: false, copies: [] };
      scene.unlocked(() => scene.batch('pad', () => {
        for (let k = scene.nodes.size; k <= PRUNE_FROM_NODES; k++) {
          scene.add({ id: `pad${k}` as NodeId, kind: 'mark', layer: 'c', pose: { x: 1e5 + k * 10, y: 1e5, width: 5, height: 5 }, data: dataOf(pad, 250) } as never);
        }
      }));
      const size = { width: 120, height: 120 };
      const commands = buildSceneViewCommands(
        scene, spec.view, drawMarked as never, undefined, undefined, undefined, undefined, { ...size, dpr: 1, paintBounds: defaultPaintBounds as never }, 1,
      );
      const view = { x: spec.view.x, y: spec.view.y, width: size.width / spec.view.scale.x, height: size.height / spec.view.scale.y };
      const all = itemsOf(scene, spec).filter((t) => t.i !== 250);
      const got = paintedItems((commands[0] as unknown as { children: never[] }).children).map((t) => lineOf(t));
      const inView = all.filter((t) => { const b = visibleBox(t); return b !== null && meets(b, view); }).map((t) => lineOf(t));
      const lines = all.map((t) => lineOf(t));
      // Everything drawn is in the full walk, in its order, and everything in view is drawn.
      let from = 0;
      for (const line of got) {
        const k = lines.indexOf(line, from);
        expect(k, line).toBeGreaterThanOrEqual(from);
        from = k + 1;
      }
      for (const line of inView) expect(got).toContain(line);
      if (got.length < lines.length) cut++;
      if (inView.length > 0) kept++;
    }), runs(100));
    expect(cut).toBeGreaterThan(20);
    expect(kept).toBeGreaterThan(20);
  }, timeoutFor(100, 200));

  it('in a worker draws the same commands from its copy of the scene', async () => {
    let drew = 0;
    await fc.assert(fc.property(drawnSpec, (spec) => {
      const page = buildDrawnScene(spec);
      const mirror = createSceneMirror({ ...drawnSceneOptions, composition: page.composition } as never);
      mirror.apply(structuredClone(createSceneDiff().next(page as unknown as AnyScene)!));
      mirror.setOverrides(structuredClone(wireOverrides(page as unknown as AnyScene)));
      const there = paintCommands(mirror.scene as unknown as DrawnScene, spec);
      const here = paintCommands(page, spec);
      expect(JSON.stringify(there)).toBe(JSON.stringify(here));
      if (paintedItems(here).length > 1) drew++;
    }), runs(RUNS));
    expect(drew).toBeGreaterThan(100);
  }, timeoutFor(RUNS, 60));
});

describe('a point pick', () => {
  it('answers with what is drawn under the point', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, fc.nat(), unit, unit, (spec, at, u, v) => {
      const scene = buildDrawnScene(spec);
      const state = createLodState();
      const items = itemsOf(scene, spec, { lod: { state } });
      const [x, y] = pointIn(items, at, u, v);
      const under = items.filter((t) => { const b = visibleBox(t); return b !== null && x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height; });
      const want = asIds(reached(spec, under, seen));
      for (const indexed of [false, true]) {
        const got = withoutOperands(spec, pick(scene, spec, pointPick(descriptor, x, y, spec.view.scale, 0), indexed, state), seen);
        expect(asIds(got.map(indexOf)), `at ${x}, ${y}`).toEqual(want);
      }
      if (want.length > 0) seen.count('hit');
      if (want.length > 1) seen.count('stacked');
    }), runs(RUNS));
    expectCounted(seen, 'hit', 'stacked', 'locked', 'unpickable', 'annotation', 'operand');
  }, timeoutFor(RUNS, 60));

  it('puts what is painted last on top', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, fc.nat(), unit, unit, (spec, at, u, v) => {
      const scene = buildDrawnScene(spec);
      const state = createLodState();
      const items = itemsOf(scene, spec, { lod: { state } });
      const rank = new Map(scene.renderOrderNodes().map((n, k) => [n.id as string, k]));
      const [x, y] = pointIn(items, at, u, v);
      const under = items.filter((t) => { const b = visibleBox(t); return b !== null && x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height; });
      const want = lastOfEach(reached(spec, under, tally()).map(nodeIdOf));
      for (const indexed of [false, true]) {
        for (const lod of [state, workedOut(scene, spec, state)]) {
          expect(withoutOperands(spec, pick(scene, spec, pointPick(descriptor, x, y, spec.view.scale, 0), indexed, lod), tally())).toEqual(want);
        }
      }
      if (want.length > 1) seen.count('stacked');
      if (want.join() !== [...want].sort((a, b) => rank.get(a)! - rank.get(b)!).join()) seen.count('out of tree order');
    }), runs(RUNS));
    expectCounted(seen, 'stacked', 'out of tree order');
  }, timeoutFor(RUNS, 60));
});

describe('a marquee', () => {
  it('takes what is drawn in it, in the order it is painted', async () => {
    const seen = tally();
    const q = fc.integer({ min: -100, max: 300 }).map((n) => n + 0.4);
    const side = fc.integer({ min: 1, max: 200 }).map((n) => n + 0.2);
    await fc.assert(fc.property(drawnSpec, q, q, side, side, (spec, x, y, width, height) => {
      const scene = buildDrawnScene(spec);
      const area = { x, y, width, height };
      const state = createLodState();
      const inside = (of: readonly DrawnItem[]) => of.filter((t) => { const b = visibleBox(t); return b !== null && meets(b, area); });
      const full = without(spec, 'lod');
      const query = { ...regionPick(rectRegion(area), 'intersect', descriptor, true), scale: spec.view.scale.x };
      const items = inside(itemsOf(scene, spec, { lod: { state } }));
      const want = lastOfEach(reached(spec, items, seen).map(nodeIdOf));
      for (const indexed of [false, true]) {
        expect(withoutOperands(spec, pick(scene, spec, query, indexed, state), seen)).toEqual(want);
      }
      // Handed no record, as a view that keeps none does, it takes each node at its full detail.
      const whole = asIds(reached(spec, inside(itemsOf(buildDrawnScene(full), full)), tally()));
      expect(asIds(withoutOperands(spec, pick(scene, spec, query, true), tally()).map(indexOf))).toEqual(whole);
      if (whole.join() !== [...want].sort((a, b) => indexOf(a) - indexOf(b)).join()) seen.count('detail honored');
      if (want.length > 0) seen.count('hit');
      if (want.length < asIds(items.map((t) => t.i)).length) seen.count('some out of reach');
    }), runs(RUNS));
    expectCounted(seen, 'hit', 'detail honored', 'locked', 'unpickable', 'annotation', 'operand', 'some out of reach');
  }, timeoutFor(RUNS, 60));
});

/** A box as the scene's bounds answer it, and as `items` cover it, held equal to within the output grid's shift. */
function expectCovers(got: Rect | null, items: readonly DrawnItem[], seen: ReturnType<typeof tally>): void {
  const want = unionOfItems(items);
  if (want === null || got === null) { expect(got).toEqual(want); return; }
  for (const k of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(got[k] - want[k]), `${k}: ${rounded(got)} against ${rounded(want)}`).toBeLessThan(2 * GRID_SHIFT + 1e-6);
  }
  if (rounded(got) !== rounded(want)) seen.count('drawn off the stored pose');
}

/** `got` holds all of `want`, to within the output grid's shift. */
function expectHolds(got: Rect | null, want: Rect | null): void {
  if (want === null) return;
  const off = GRID_SHIFT + 1e-6;
  expect(got).not.toBeNull();
  expect(got!.x).toBeLessThanOrEqual(want.x + off);
  expect(got!.y).toBeLessThanOrEqual(want.y + off);
  expect(got!.x + got!.width).toBeGreaterThanOrEqual(want.x + want.width - off);
  expect(got!.y + got!.height).toBeGreaterThanOrEqual(want.y + want.height - off);
}

describe('bounds', () => {
  const boxer = (scene: DrawnScene) => {
    const world = worldPoses(scene);
    const reads = drawnBoundsScene(scene);
    return { world, boxOf: (id: NodeId): Rect => { const { x, y, width, height } = drawnAabbOf(reads, id, world(id), { worldPoseOf: world as never }); return { x, y, width, height }; } };
  };

  // The kit cannot know of the paint `drawMarked` adds over a bare group, so what a group paints is said here.
  const paints = (node: { kind: string; data: unknown }) => node.kind !== 'group' || !(node.data as DrawnData).bare || (node.data as DrawnData).badge;
  const boxesOf = (scene: DrawnScene, layers?: DrawnBoundsScene['layers']) =>
    contentBoxes({ ...drawnBoundsScene(scene), ...(layers ? { layers } : {}) }, worldPoses(scene), { paints });

  it('of the content are the union of everything drawn, in every copy, cut to the clips above it', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (full) => {
      const spec = without(full, 'lod');
      const scene = buildDrawnScene(spec);
      const { world, boxOf } = boxer(scene);
      const whole = itemsOf(scene, spec, { camera: null });
      const items = seenItems(spec, whole);
      const { boxOf: read, ...rest } = boxesOf(scene);
      expectCovers(sceneContentBounds(scene, read, (n) => world(n.id), rest), items, seen);
      // Told only whole boxes, it can answer a larger box and never cuts off something drawn.
      expectHolds(sceneContentBounds(scene, boxOf, (n) => world(n.id)), unionOfItems(items));
      const differs = (what: string, of: readonly DrawnItem[]) => { if (rounded(unionOfItems(of)) !== rounded(unionOfItems(items))) seen.count(what); };
      differs('faded counts', items.filter((t) => t.alpha > 0));
      differs('an unpainted group box counts', items.filter((t) => t.part !== 'frame'));
      differs('clips', whole.filter((t) => t.part !== 'frame' || !spec.nodes[t.i]!.clip));
      differs('a clipping group that paints no box', whole.flatMap((t) => { const box = visibleBox(t); return box ? [{ ...t, box }] : []; }));
      differs('detail ignored', seenItems(full, itemsOf(buildDrawnScene(full), full, { camera: null })));
      if (items.some((t) => t.copied && t.clips.length > 1)) seen.count('copies between clips');
      differs('copies', items.filter((t) => !t.copied));
      if (items.length === 0) seen.count('nothing');
    }), runs(RUNS));
    expectCounted(seen, 'drawn off the stored pose', 'faded counts', 'an unpainted group box counts', 'clips', 'a clipping group that paints no box', 'copies between clips', 'detail ignored', 'copies', 'nothing');
  }, timeoutFor(RUNS, 60));

  it('of some nodes are the union of what is drawn at and under them, in every copy, cut to the clips above them, on the layers asked for', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, fc.array(fc.nat(), { maxLength: 3 }), (full, at) => {
      const spec = without(full, 'lod');
      const scene = buildDrawnScene(spec);
      // A layer is left out by what the reader is told, as an export leaves out annotations.
      const shown = without(spec, 'annotations');
      const off = new Set<string>(shown.layers.filter((l) => !l.visible).map((l) => l.id));
      const world = worldPoses(scene);
      const layers = shown.layers.map((l) => ({ id: l.id, visible: l.visible }));
      const reads = { ...drawnBoundsScene(scene), layers };
      const boxOf = (id: NodeId) => drawnAabbOf(reads, id, world(id), { worldPoseOf: world as never });
      const ids = at.map((k) => k % spec.nodes.length);
      const whole = itemsOf(buildDrawnScene(shown), shown, { camera: null }).filter((t) => selfAndAbove(spec, t.i).some((k) => ids.includes(k)));
      const under = seenItems(spec, whole);
      const asked = { of: ids.map(nodeIdOf), layerDraws: (l: string) => !off.has(l) };
      expectHolds(sceneContentBounds(scene, boxOf, (n) => world(n.id), asked), unionOfItems(under));
      const { boxOf: read, ...rest } = boxesOf(scene, layers);
      expectCovers(sceneContentBounds(scene, read, (n) => world(n.id), { ...asked, ...rest }), under, seen);
      if (rounded(unionOfItems(whole)) !== rounded(unionOfItems(under))) seen.count('clips');
      if (under.some((t) => t.copied)) seen.count('copies');
      if (ids.length > 0 && under.length === 0) seen.count('nothing');
      if (spec.layers.some((l) => l.visible && l.annotation) && under.length > 0) seen.count('a layer left out');
    }), runs(RUNS));
    expectCounted(seen, 'copies', 'clips', 'nothing', 'a layer left out');
  }, timeoutFor(RUNS, 60));

  it('of a node are the union of what is drawn at and under it, its copies left out', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (full) => {
      const spec = without(full, 'lod');
      const scene = buildDrawnScene(spec);
      const { boxOf } = boxer(scene);
      const items = itemsOf(scene, spec, { camera: null });
      const authored = items.filter((t) => !t.copied);
      for (const i of new Set(authored.map((t) => t.i))) {
        const under = (of: readonly DrawnItem[]) => of.filter((t) => selfAndAbove(spec, t.i).includes(i));
        expectCovers(boxOf(nodeIdOf(i)), under(authored), seen);
        if (rounded(unionOfItems(under(items))) !== rounded(unionOfItems(under(authored)))) seen.count('copies left out');
        if (under(authored).length > 1) seen.count('members');
      }
    }), runs(RUNS));
    expectCounted(seen, 'copies left out', 'members', 'drawn off the stored pose');
  }, timeoutFor(RUNS, 60));
});


it('agrees on a computed outline clip under a turned parent', () => {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const group = scene.add({ kind: 'group', layer: 'main', pose: { ...box, rotation: Math.PI / 2 }, data: {} });
  const clipper = scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: box, data: {}, clip: 'outline',
    dependsOn: [group], derivePath: () => ({ kind: 'rect', x: 2, y: 3, width: 4, height: 2 }),
  });
  scene.add({ kind: 'mark', layer: 'main', parent: clipper, pose: box, data: {} });

  const source = scenePickSource(scene);
  const container = scene.get(clipper)!;
  const pose = source.poseOf(container);
  const picked = ownClipOf(container, pose, () => source.derivedPathOf?.(container, pose))!;
  const bounds = boundsOfPath(picked);

  const clips = (commands: readonly DrawCommand[]): Path[] => commands.flatMap((cmd) =>
    cmd.kind !== 'group' ? [] : [...(cmd.clip ? [cmd.clip] : []), ...clips(cmd.children)]);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  expect(clips(buildSceneViewCommands(scene, view, defaultDrawOne)).map(boundsOfPath)).toEqual([bounds]);
  const world = worldPoses(scene);
  const levels = new ContentLevels(scene, (node) => world(node.id) ?? node.pose, {});
  expect(levels.clipOf(clipper)?.box).toEqual({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
});

import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { commitOps, copyOps, createScene, targetTransformOf, localToWorld, unionOfChildren, scenePoseFrame, loadScene, type ActionDeps, type InvocationCtx, type NodeId, type OngoingHandle, type OngoingInvoker, type RectPose, IDENTITY_POSE_COMPOSITION, type PoseComposition } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import type { DiagramEdge } from '../edgeTrait';
import { waypointFollower } from '../waypointFollower';
import { diagramCanDropInto } from './canDropInto';
import { CONTAINER_STENCILS, addLane, canAddLane, canReleaseMembers, containerBuild, lanesOf, releaseMembers, type ContainerStencil, type PoolStencil } from './containerStencils';
import { laneResizeFrame } from './containerActions';
import { createLaneAffordance, laneResizeLocked, poolLanesOf } from './laneBoundaryLayer';
import { laneStackLayout } from './laneStack';
import { titleIdOf } from './trait';
import { createEditContainerTitleAction } from './containerTitle';
import { moveAction, resizeAction } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

type Scene = ReturnType<typeof makeScene>;

function makeScene(composition?: PoseComposition<RectPose>) {
  return createScene<Record<string, unknown>, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), ...(composition ? { composition } : {}),
  });
}

const stencil = (id: string) => CONTAINER_STENCILS.find((s) => s.id === id)!;

function build(scene: Scene, id: string, at: RectPose): string {
  let n = 0;
  const built = containerBuild(stencil(id), at, {
    layer: 'main', newId: () => `${id}${n++ === 0 ? '' : `-${n - 1}`}`, composition: scene.composition as PoseComposition<RectPose>,
  });
  commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
  return built.id;
}

/** A shape drawn at `at` in world, stored in `parent`'s frame. */
function shape(scene: Scene, id: string, at: RectPose, parent?: string): void {
  const pose = scenePoseFrame(scene as never).localUnder((parent ?? null) as NodeId | null, at) as RectPose;
  scene.add({
    id: id as NodeId, kind: 'mark', layer: 'main', pose, data: { diagram: { outline: 'rect' } },
    ...(parent ? { parent: parent as NodeId } : {}),
  });
}

function edge(scene: Scene, id: string, from: string, to: string, waypoints: Vec2[]): void {
  scene.add({
    id: id as NodeId, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { diagram: { from: {}, to: {}, waypoints } }, dependsOn: [from as NodeId, to as NodeId], derivePath: EDGE_DERIVE_PATH as never,
  });
}

/** Where `id` draws. */
const pose = (scene: Scene, id: string) => scenePoseFrame(scene as never).world(id as NodeId) as RectPose;
const parentOf = (scene: Scene, id: string) => scene.get(id as NodeId)?.parent ?? null;

function drag(scene: Scene, ids: string[], from: Vec2, to: Vec2): OngoingHandle {
  const deps = {
    operands: { get: () => ids, adapterMethods: undefined },
    scene,
    layout: { getLayout: (id: string) => scene.layoutOf(id as NodeId) },
    canDropInto: diagramCanDropInto(scene),
    transformFollowers: [waypointFollower(scene)],
  } as unknown as ActionDeps;
  const at = (p: Vec2, moving: boolean) => ({
    world: p, screen: p, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps,
    drag: moving ? { start: from, current: p, delta: { x: p.x - from.x, y: p.y - from.y } } : undefined,
  }) as unknown as InvocationCtx;
  const handle = (moveAction.invoker as OngoingInvoker).start(at(from, false)) as OngoingHandle;
  handle.onMove!(at(to, true));
  handle.onEnd!(at(to, true), 'commit');
  return handle;
}

describe('containers in a scene', () => {
  it('takes a shape dragged into its body as a member, in the move\'s one entry', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 's', { x: 0, y: 0, width: 40, height: 20 });
    const entries = scene.historyIndex();
    drag(scene, ['s'], { x: 20, y: 10 }, { x: 200, y: 200 });
    expect(parentOf(scene, 's')).toBe('container');
    expect(pose(scene, 's')).toMatchObject({ x: 180, y: 190 });
    expect(scene.historyIndex()).toBe(entries + 1);
    scene.undo();
    expect(parentOf(scene, 's')).toBe(null);
  });

  it('takes the shapes of a drag that holds their connectors too, which stay in their parent', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 'a', { x: 0, y: 0, width: 40, height: 20 });
    shape(scene, 'b', { x: 80, y: 40, width: 40, height: 20 });
    edge(scene, 'ab', 'a', 'b', [{ x: 60, y: 10 }]);
    const entries = scene.historyIndex();
    const before = JSON.stringify(scene.toJSON());
    drag(scene, ['a', 'ab', 'b'], { x: 20, y: 10 }, { x: 180, y: 180 });
    expect([parentOf(scene, 'a'), parentOf(scene, 'b'), parentOf(scene, 'ab')]).toEqual(['container', 'container', null]);
    expect(pose(scene, 'a')).toMatchObject({ x: 160, y: 170 });
    expect(pose(scene, 'b')).toMatchObject({ x: 240, y: 210 });
    expect(scene.get('ab' as NodeId)!.data).toMatchObject({ diagram: { waypoints: [{ x: 220, y: 180 }] } });
    expect(scene.historyIndex()).toBe(entries + 1);
    scene.undo();
    expect(JSON.stringify(scene.toJSON())).toBe(before);
  });

  it('carries the bends of a connector whose ends are dragged into it without it', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 'a', { x: 0, y: 0, width: 40, height: 20 });
    shape(scene, 'b', { x: 80, y: 40, width: 40, height: 20 });
    edge(scene, 'ab', 'a', 'b', [{ x: 60, y: 10 }]);
    drag(scene, ['a', 'b'], { x: 20, y: 10 }, { x: 180, y: 180 });
    expect(parentOf(scene, 'a')).toBe('container');
    expect(scene.get('ab' as NodeId)!.data).toMatchObject({ diagram: { waypoints: [{ x: 220, y: 180 }] } });
  });

  it('lets the shapes out of a drag that holds their connector too', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 'a', { x: 120, y: 150, width: 40, height: 20 }, 'container');
    shape(scene, 'b', { x: 260, y: 200, width: 40, height: 20 }, 'container');
    edge(scene, 'ab', 'a', 'b', []);
    drag(scene, ['a', 'b', 'ab'], { x: 140, y: 160 }, { x: 640, y: 660 });
    expect([parentOf(scene, 'a'), parentOf(scene, 'b'), parentOf(scene, 'ab')]).toEqual([null, null, null]);
    expect(pose(scene, 'a')).toMatchObject({ x: 620, y: 650 });
  });

  it('does not take a shape dropped on its header', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 's', { x: 0, y: 0, width: 40, height: 20 });
    drag(scene, ['s'], { x: 20, y: 10 }, { x: 200, y: 110 });
    expect(parentOf(scene, 's')).toBe(null);
  });

  it('releases a member dragged out of it', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 's', { x: 150, y: 150, width: 40, height: 20 }, 'container');
    drag(scene, ['s'], { x: 160, y: 160 }, { x: 600, y: 600 });
    expect(parentOf(scene, 's')).toBe(null);
    expect(pose(scene, 's')).toMatchObject({ x: 590, y: 590 });
  });

  it('carries its members, its title, and their connectors\' waypoints when it moves', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 'a', { x: 120, y: 150, width: 40, height: 20 }, 'container');
    shape(scene, 'b', { x: 260, y: 200, width: 40, height: 20 }, 'container');
    edge(scene, 'ab', 'a', 'b', [{ x: 200, y: 160 }]);
    const title = pose(scene, titleIdOf('container'));
    drag(scene, ['container'], { x: 110, y: 110 }, { x: 160, y: 140 });
    expect(pose(scene, 'a')).toMatchObject({ x: 170, y: 180 });
    expect(pose(scene, titleIdOf('container'))).toMatchObject({ x: title.x + 50, y: title.y + 30 });
    expect((scene.get('ab' as NodeId)!.data.diagram as DiagramEdge).waypoints).toEqual([{ x: 250, y: 190 }]);
  });

  it('leaves its members where they are when it is resized', () => {
    const scene = makeScene();
    const id = build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 's', { x: 150, y: 150, width: 40, height: 20 }, id);
    const deps = { operands: { get: () => [id] }, scene } as unknown as ActionDeps;
    const ctx = (current: Vec2) => ({
      world: current, screen: current, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps,
      drag: {
        start: { x: 100, y: 100 }, current, delta: { x: current.x - 100, y: current.y - 100 },
        affordance: { kind: 'handle:top-left', targetIds: [id], anchor: { x: 'max', y: 'max' } },
      },
    }) as unknown as InvocationCtx;
    const handle = (resizeAction.invoker as OngoingInvoker).start(ctx({ x: 100, y: 100 }), undefined) as OngoingHandle;
    handle.onMove!(ctx({ x: 40, y: 60 }));
    handle.onEnd!(ctx({ x: 40, y: 60 }), 'commit');
    expect(pose(scene, id)).toMatchObject({ x: 40, y: 60, width: 300, height: 200 });
    expect(pose(scene, 's')).toEqual({ x: 150, y: 150, width: 40, height: 20 });
    expect(pose(scene, titleIdOf(id))).toMatchObject({ x: 40, y: 60, width: 300 });
  });

  it.each(['container', 'pool-rows'])('keeps titles attached to a duplicated %s', (stencilId) => {
    const scene = makeScene();
    const original = build(scene, stencilId, { x: 0, y: 0, width: 480, height: 240 });
    const { ops, copies: [copy] } = copyOps(scene as never, [original], (_id, node) => ({ pose: node.pose }), 'Duplicate');
    commitOps({ scene } as unknown as ActionDeps, ops, 'Duplicate');
    const title = scene.childrenOf(copy!).find((id) => typeof scene.get(id)?.data.text === 'string')!;
    expect(title).toBeDefined();
    const before = pose(scene, title);
    const box = pose(scene, copy!);
    scene.setPose(copy!, { ...box, width: box.width + 100, height: box.height + 100 });
    expect(pose(scene, title).width).toBeCloseTo(before.width + 100);
    const at = { x: box.x + 1, y: box.y + 1 };
    const deps = { scene, nodeAtPoint: () => copy } as unknown as ActionDeps;
    const action = createEditContainerTitleAction((id) => {
      expect(id).toBe(copy);
      scene.update(title, { data: { ...scene.get(title)!.data, text: 'Renamed copy' } });
    });
    scene.setLocked(title, true);
    expect(action.enabled?.(deps, at)).not.toBe(true);
    scene.setLocked(title, false);
    expect(action.enabled?.(deps, at)).toBe(true);
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    action.invoker.run(deps, { world: at });
    expect(scene.get(title)!.data.text).toBe('Renamed copy');
    releaseMembers(scene as never, copy!);
    expect(scene.get(title)).toBeUndefined();
    expect(scene.get(titleIdOf(original) as NodeId)).toBeDefined();
  });

  it.each([
    ['container', 0], ['container', Math.PI / 2], ['pool-rows', 0], ['pool-rows', Math.PI / 2],
  ] as const)('keeps the %s header title fixed and editable at rotation %s', (stencilId, rotation) => {
    const scene = makeScene();
    const root = build(scene, stencilId, { x: 0, y: 0, width: 480, height: 240 }) as NodeId;
    if (rotation !== 0) scene.setPose(root, { ...scene.get(root)!.pose, rotation });
    const region = (stencilId === 'pool-rows' ? lanesOf(scene as never, root)[0]! : root) as NodeId;
    const title = titleIdOf(region) as NodeId;
    const frame = scenePoseFrame(scene as never);
    const before = frame.world(title) as RectPose;
    scene.scroll.set(region, { x: 11, y: 20 });
    expect(frame.world(title)).toEqual(before);
    const at = localToWorld(targetTransformOf(before), before.x + before.width / 2, before.y + before.height / 2);
    const deps = { scene, nodeAtPoint: () => region } as unknown as ActionDeps;
    const edits: string[] = [];
    const action = createEditContainerTitleAction((id) => { edits.push(id); });
    expect(action.enabled?.(deps, at)).toBe(true);
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    action.invoker.run(deps, { world: at });
    expect(edits).toEqual([region]);
  });

  it('declines a release when the destination layout refuses its arrivals', () => {
    const scene = makeScene();
    const outer = build(scene, 'container', { x: 0, y: 0, width: 400, height: 300 });
    const { id: inner, ops } = containerBuild(stencil('container'), { x: 25, y: 50, width: 250, height: 180 },
      { layer: 'main', newId: () => 'inner', parent: outer });
    commitOps({ scene } as unknown as ActionDeps, ops, 'Insert');
    shape(scene, 'one', { x: 60, y: 100, width: 30, height: 30 }, inner);
    shape(scene, 'two', { x: 110, y: 100, width: 30, height: 30 }, inner);
    const layout = scene.layoutOf(outer as NodeId)!;
    scene.setLayout(outer as NodeId, { ...layout, arrive: (_container, _children, arriving) => arriving.size > 1 ? null : undefined });
    const before = scene.historyIndex();
    const canDrop = diagramCanDropInto(scene);
    expect(canReleaseMembers(scene as never, inner, canDrop)).toBe(false);
    releaseMembers(scene as never, inner, canDrop);
    expect(scene.get(inner as NodeId)).toBeDefined();
    expect(scene.historyIndex()).toBe(before);
  });

  it('keeps nested envelope contents in place when released', () => {
    const scene = makeScene();
    const region = build(scene, 'container', { x: 200, y: 100, width: 300, height: 200 });
    for (const [id, parent] of [['outer', region], ['inner', 'outer']] as const) {
      scene.add({
        id: id as NodeId, kind: 'group', layer: 'main', parent: parent as NodeId,
        pose: { x: 0, y: 0, width: 0, height: 0 }, data: {}, dependsOn: 'children', derivePose: unionOfChildren,
      });
    }
    const at = { x: 250, y: 170, width: 30, height: 30 };
    shape(scene, 'member', at, 'inner');
    releaseMembers(scene as never, region);
    expect(scene.get('member' as NodeId)?.parent).toBe('inner');
    expect(scenePoseFrame(scene as never).world('member' as NodeId)).toMatchObject(at);
  });

  it('takes its members when deleted, and keeps them on release, in one entry each', () => {
    const scene = makeScene();
    build(scene, 'container', { x: 100, y: 100, width: 240, height: 160 });
    shape(scene, 's', { x: 150, y: 150, width: 40, height: 20 }, 'container');
    scene.remove('container' as NodeId);
    expect(scene.get('s' as NodeId)).toBeUndefined();
    scene.undo();
    const entries = scene.historyIndex();
    releaseMembers(scene as never, 'container');
    expect(scene.get('container' as NodeId)).toBeUndefined();
    expect(scene.get(titleIdOf('container') as NodeId)).toBeUndefined();
    expect(parentOf(scene, 's')).toBe(null);
    expect(pose(scene, 's')).toEqual({ x: 150, y: 150, width: 40, height: 20 });
    expect(scene.historyIndex()).toBe(entries + 1);
  });
});

describe('pools in a scene', () => {
  const lanePoses = (scene: Scene, pool: string) => lanesOf(scene as never, pool).map((id) => pose(scene, id));

  it('start with two lanes stacked along the pool, past its header', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    expect(lanePoses(scene, pool)).toEqual([
      { x: 32, y: 0, width: 448, height: 120 },
      { x: 32, y: 120, width: 448, height: 120 },
    ]);
  });

  it('take a shape dropped in a lane as that lane\'s member, and refuse one dropped on the pool', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [, second] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 600, y: 0, width: 40, height: 20 });
    drag(scene, ['s'], { x: 610, y: 10 }, { x: 300, y: 180 });
    expect(parentOf(scene, 's')).toBe(second);
    shape(scene, 't', { x: 600, y: 0, width: 40, height: 20 });
    drag(scene, ['t'], { x: 610, y: 10 }, { x: 10, y: 100 });
    expect(parentOf(scene, 't')).toBe(null);
  });

  it('start long enough to hold more lanes than fit where they are drawn', () => {
    const scene = makeScene();
    const built = containerBuild({ ...stencil('pool-rows') as PoolStencil, lanes: ['A', 'B', 'C', 'D', 'E'] }, { x: 0, y: 0, width: 480, height: 100 }, {
      layer: 'main', newId: (() => { let n = 0; return () => `p${n++}`; })(),
    });
    const stored = built.ops.map((op) => (op as unknown as { args: { node: { id: string; pose: RectPose } } }).args.node);
    expect(stored.find((n) => n.id === built.id)!.pose.height).toBe(200);
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    expect(pose(scene, built.id).height).toBe(200);
    expect(lanePoses(scene, built.id).at(-1)).toMatchObject({ y: 160, height: 40 });
  });

  it('hold their lanes when resized smaller than the lanes can shrink to', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [, second] = lanesOf(scene as never, pool);
    scene.setPose(pool as NodeId, { ...(scene.get(pool as NodeId)!.pose as RectPose), height: 100 });
    expect(pose(scene, second!)).toMatchObject({ y: 120, height: 40 });
    expect(pose(scene, pool)).toMatchObject({ height: 160 });
  });

  it('keep their lanes in the body of a pool drawn narrower than its header', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 20, height: 240 });
    const lane = addLane(scene as never, pool)!;
    for (const id of lanesOf(scene as never, pool)) expect(pose(scene, id)).toMatchObject({ x: 20, width: 0 });
    expect(lanesOf(scene as never, pool)).toContain(lane);
    let n = 0;
    const built = containerBuild(stencil('pool-rows'), { x: 0, y: 0, width: 20, height: 240 }, { layer: 'main', newId: () => `q${n++}` });
    const lanes = built.ops.map((op) => (op as unknown as { args: { node: { id: string; pose: RectPose } } }).args.node)
      .filter((node) => node.id !== built.id && !node.id.endsWith('/title'));
    expect(lanes.map((node) => node.pose)).toMatchObject([{ x: 20, width: 0 }, { x: 20, width: 0 }]);
  });

  it('releases its only lane under a locked title that stays in place', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, last] = lanesOf(scene as never, pool);
    releaseMembers(scene as never, first!);
    const title = titleIdOf(pool) as NodeId;
    scene.setLocked(title, true);
    const before = scene.get(title)!.pose;
    expect(canReleaseMembers(scene as never, last!)).toBe(true);
    releaseMembers(scene as never, last!);
    expect(lanesOf(scene as never, pool)).toEqual([]);
    expect(scene.get(title)!.pose).toEqual(before);
    expect(addLane(scene as never, pool)).not.toBeNull();
    expect(scene.get(title)!.pose).toEqual(before);
  });

  it('refuses an add that would straighten a locked lane', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    const save = JSON.parse(JSON.stringify(scene.toJSON())) as { nodes: { id: string; pose: RectPose }[] };
    save.nodes.find((n) => n.id === first)!.pose.rotation = 0.01;
    const back = loadScene(save as never, { registry: withDiagramRegistry() });
    back.setLocked(first!, true);
    expect(canAddLane(back as never, pool)).toBe(false);
    expect(addLane(back as never, pool)).toBeNull();
  });

  it('keeps the stored poses of locked nodes through allowed lane edits', async () => {
    await fc.assert(fc.property(fc.integer({ min: 0, max: 2 }), fc.integer({ min: 0, max: 2 }), fc.boolean(), (locked, index, release) => {
      const scene = makeScene();
      const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
      addLane(scene as never, pool);
      const lanes = lanesOf(scene as never, pool);
      scene.setLocked(lanes[locked]!, true);
      const poses = scene.renderOrderNodes().filter((node) => scene.isLocked(node.id)).map((node) => [node.id, node.pose] as const);
      if (release) {
        if (!canReleaseMembers(scene as never, lanes[index]!)) return;
        releaseMembers(scene as never, lanes[index]!);
      } else {
        if (!canAddLane(scene as never, pool, index)) return;
        expect(addLane(scene as never, pool, index)).not.toBeNull();
      }
      for (const [id, pose] of poses) expect(scene.get(id)?.pose).toEqual(pose);
    }), { numRuns: 25 });
  });

  it('release a lane past a locked lane before it, which the restack leaves in place', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    addLane(scene as never, pool);
    const [first, second, third] = lanesOf(scene as never, pool);
    scene.setLocked(first!, true);
    expect(canReleaseMembers(scene as never, third!)).toBe(true);
    expect(canReleaseMembers(scene as never, second!)).toBe(true);
    releaseMembers(scene as never, third!);
    expect(lanesOf(scene as never, pool)).toEqual([first, second]);
  });

  it('add no lane where the add would move a locked lane, and add one past it', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    scene.setLocked(second!, true);
    const entries = scene.historyIndex();
    expect(addLane(scene as never, pool, 0)).toBeNull();
    expect(addLane(scene as never, pool, 1)).toBeNull();
    expect(scene.historyIndex()).toBe(entries);
    expect(lanesOf(scene as never, pool)).toEqual([first, second]);
    const lane = addLane(scene as never, pool);
    expect(lanesOf(scene as never, pool)).toEqual([first, second, lane]);
  });

  it('inserts at the requested index between overlapping saved lanes', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    const save = JSON.parse(JSON.stringify(scene.toJSON())) as { nodes: { id: string; pose: RectPose }[] };
    save.nodes.find((n) => n.id === second)!.pose.y = 55;
    const back = loadScene(save as never, { registry: withDiagramRegistry() });
    const lane = addLane(back as never, pool, 1);
    expect(lanesOf(back as never, pool)).toEqual([first, lane, second]);
  });

  it('add no lane past a locked lane that the layout would move by growing a lane before it to its least', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    const save = JSON.parse(JSON.stringify(scene.toJSON())) as { nodes: { id: string; pose: RectPose }[] };
    const poseIn = (id: string) => save.nodes.find((n) => n.id === id)!.pose;
    poseIn(first!).height = 20;
    poseIn(second!).y = 20;
    poseIn(pool).height = 140;
    const back = loadScene(save as never, { registry: withDiagramRegistry() });
    back.setLocked(second!, true);
    expect(addLane(back as never, pool)).toBeNull();
  });

  it('refuse a lane resize that would restack a locked lane before it sitting off its place', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    const save = JSON.parse(JSON.stringify(scene.toJSON())) as { nodes: { id: string; pose: RectPose }[] };
    save.nodes.find((n) => n.id === first)!.pose.y = 10;
    const back = loadScene(save as never, { registry: withDiagramRegistry() });
    back.setLocked(first!, true);
    expect(laneResizeLocked(back as never, poolLanesOf(back as never, pool)!, 1)).toBe(true);
  });

  it('add a lane past a locked lane in a pool at a fractional place, where the lane stays put', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 123.456, y: 0.3, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    scene.setLocked(first!, true);
    scene.setLocked(second!, true);
    const lane = addLane(scene as never, pool);
    expect(lane).not.toBeNull();
    expect(lanesOf(scene as never, pool)).toEqual([first, second, lane]);
  });

  it('refuse a lane added at a negative or fractional index, and add one past the end at the end', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    expect(() => addLane(scene as never, pool, -1)).toThrow(RangeError);
    expect(() => addLane(scene as never, pool, 1.5)).toThrow(RangeError);
    expect(lanesOf(scene as never, pool)).toHaveLength(2);
    const lane = addLane(scene as never, pool, 9);
    expect(lanesOf(scene as never, pool).at(-1)).toBe(lane);
  });

  it('read the header the layout lays them out under where their node carries none', () => {
    const scene = makeScene();
    const layout = laneStackLayout({ axis: 'y', headerSize: 40 });
    let n = 0;
    const built = containerBuild(stencil('pool-rows'), { x: 0, y: 0, width: 480, height: 240 }, { layer: 'main', newId: () => `p${n++}` });
    type Spec = { id: string; layout?: unknown; data: { diagram: { container: Record<string, unknown> } } };
    for (const op of built.ops) {
      const { node } = (op as unknown as { args: { node: Spec } }).args;
      if (node.id !== built.id) { scene.add(node as never); continue; }
      const { header: _, ...container } = node.data.diagram.container;
      scene.add({ ...node, layout, data: { ...node.data, diagram: { ...node.data.diagram, container } } } as never);
    }
    const frame = laneResizeFrame(scene as never, poolLanesOf(scene as never, built.id)!, 0, 160);
    expect(frame.get(titleIdOf(built.id))).toMatchObject({ height: 40 });
    // Laid out under that header, and the first lane locked: the add leaves it where it is, so it may go ahead.
    const [first] = lanesOf(scene as never, built.id);
    for (const id of lanesOf(scene as never, built.id)) scene.setPose(id, { ...(scene.get(id)!.pose as RectPose), x: 40, width: 440 });
    scene.setLocked(first!, true);
    const lane = addLane(scene as never, built.id, 1);
    expect(lane).not.toBeNull();
    expect(pose(scene, lane!).x).toBe(40);
  });

  it('add a lane past a locked first lane when their content is scrolled', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    scene.setLocked(first!, true);
    scene.scroll.set(pool as NodeId, { x: 0, y: 20 });
    const lane = addLane(scene as never, pool);
    expect(lanesOf(scene as never, pool).at(-1)).toBe(lane);
    expect(scene.get(first!)!.pose).toMatchObject({ y: 0, height: 120 });
  });

  it('add a lane before the one named when their content is scrolled', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    scene.scroll.set(pool as NodeId, { x: 0, y: 80 });
    const lane = addLane(scene as never, pool, 1);
    expect(lanesOf(scene as never, pool)).toEqual([first, lane, second]);
  });

  it('add no lane to a flattened pool, wherever in the stack it is asked for', () => {
    for (const empty of [false, true]) {
      const scene = makeScene();
      const pool = build(scene, 'pool-rows', { x: 100, y: 50, width: 480, height: 240 });
      if (empty) for (const lane of lanesOf(scene as never, pool)) scene.remove(lane);
      scene.setPose(pool as NodeId, { ...(scene.get(pool as NodeId)!.pose as RectPose), transform: [0, 0, 0, 1] } as RectPose);
      const entries = scene.historyIndex();
      for (const index of [undefined, 0]) expect(addLane(scene as never, pool, index)).toBeNull();
      expect(createLaneAffordance(scene as never).regions({} as never, { x: 0, y: 0, scale: { x: 1, y: 1 } }).map((r) => r.id)).not.toContain(`${pool}:add-lane`);
      expect(lanesOf(scene as never, pool)).toHaveLength(empty ? 0 : 2);
      expect(scene.historyIndex()).toBe(entries);
    }
  });

  it('title an added lane with a number no lane of the pool has', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    releaseMembers(scene as never, lanesOf(scene as never, pool)[0]!);
    const lane = addLane(scene as never, pool)!;
    expect((scene.get(titleIdOf(lane) as NodeId)!.data as { text: string }).text).toBe('Lane 3');
  });

  it('grow by a lane added at the end, in one entry', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const entries = scene.historyIndex();
    const lane = addLane(scene as never, pool)!;
    expect(lanesOf(scene as never, pool).at(-1)).toBe(lane);
    expect(pose(scene, lane)).toEqual({ x: 32, y: 240, width: 448, height: 120 });
    expect(pose(scene, pool)).toMatchObject({ height: 360 });
    expect(scene.historyIndex()).toBe(entries + 1);
  });

  it.each([['pool-rows', 80, 80], ['pool-rows', 30, 40], ['pool-columns', 80, 80], ['pool-columns', 30, 40]])(
    'fill an empty %s %i along its stack with its first lane', (id, along, filled) => {
      const scene = makeScene();
      const key = id === 'pool-rows' ? 'height' : 'width';
      let n = 0;
      const built = containerBuild({ ...stencil(id) as PoolStencil, lanes: [] }, { x: 10, y: 20, width: 300, height: 300, [key]: along }, {
        layer: 'main', newId: () => `p${n++}`,
      });
      commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
      const lane = addLane(scene as never, built.id)!;
      expect(pose(scene, built.id)[key]).toBe(filled);
      expect(pose(scene, lane)).toMatchObject({ [key]: filled, ...(key === 'height' ? { x: 42, y: 20 } : { x: 10, y: 52 }) });
    });

  it('resize and add lanes past a header on the stack\'s own axis', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-columns', { x: 0, y: 0, width: 432, height: 300 });
    const { data } = scene.get(pool as NodeId)! as unknown as { data: { diagram: { container: object } } };
    const container = { ...data.diagram.container, header: { side: 'left', size: 32 } };
    scene.update(pool as NodeId, { data: { ...data, diagram: { ...data.diagram, container } } });
    scene.setPose(pool as NodeId, { ...pose(scene, pool), width: 440 });
    const [first, second] = lanesOf(scene as never, pool);
    expect(pose(scene, first!)).toMatchObject({ x: 32, width: 216 });
    expect(pose(scene, second!)).toMatchObject({ x: 248, width: 192 });
    const frame = laneResizeFrame(scene as never, poolLanesOf(scene as never, pool)!, 0, 250);
    for (const [id, p] of frame) scene.setPose(id as NodeId, p);
    for (const [id, p] of frame) expect(scene.get(id as NodeId)!.pose).toMatchObject(p);
    expect(pose(scene, pool)).toMatchObject({ width: 474 });
    const lane = addLane(scene as never, pool)!;
    expect(pose(scene, lane)).toMatchObject({ x: 474, width: 120 });
    expect(pose(scene, pool)).toMatchObject({ width: 594 });
  });

  it('add a lane where the pool draws, where poses do not compose', () => {
    const scene = makeScene(IDENTITY_POSE_COMPOSITION as never);
    const pool = build(scene, 'pool-rows', { x: 300, y: 500, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    const lane = addLane(scene as never, pool)!;
    expect(lanesOf(scene as never, pool)).toEqual([first, second, lane]);
    expect(pose(scene, lane)).toEqual({ x: 332, y: 740, width: 448, height: 120 });
    expect(pose(scene, pool)).toMatchObject({ y: 500, height: 360 });
    const between = addLane(scene as never, pool, 1)!;
    expect(lanesOf(scene as never, pool)).toEqual([first, between, second, lane]);
    expect(pose(scene, between)).toMatchObject({ x: 332, y: 620 });
  });

  it('add a lane at the end of a turned pool\'s stack', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    scene.setPose(pool as NodeId, { ...(scene.get(pool as NodeId)!.pose as RectPose), rotation: Math.PI / 2 });
    const lane = addLane(scene as never, pool)!;
    expect(lanesOf(scene as never, pool).at(-1)).toBe(lane);
    expect(scene.get(lane as NodeId)!.pose).toMatchObject({ x: 32, y: 240, width: 448, height: 120 });
  });

  it('move a later lane\'s members when a lane goes in before it', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [, second] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 150, width: 40, height: 20 }, second);
    addLane(scene as never, pool, 1);
    expect(lanesOf(scene as never, pool)[2]).toBe(second);
    expect(pose(scene, second!)).toMatchObject({ y: 240 });
    expect(pose(scene, 's')).toMatchObject({ x: 100, y: 270 });
  });

  it('put a lane nudged out of its stack back in it, members and all, in the nudge\'s entry', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 30, width: 40, height: 20 }, first);
    const entries = scene.historyIndex();
    const nudge = presets.nudge.actions!.find((a) => a.id === 'nudge.down')!.invoker as { run: (d: never, p?: never) => void };
    nudge.run({ scene, operands: { get: () => [first!] } } as never, { magnitude: 'large' } as never);
    expect(pose(scene, first!)).toEqual({ x: 32, y: 0, width: 448, height: 120 });
    expect(pose(scene, 's')).toMatchObject({ y: 30 });
    expect(scene.historyIndex()).toBe(entries + 1);
  });

  it('reorder lanes dragged by the header, members and all', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 30, width: 40, height: 20 }, first);
    shape(scene, 't', { x: 100, y: 150, width: 40, height: 20 }, second);
    drag(scene, [second!], { x: 40, y: 180 }, { x: 40, y: 20 });
    expect(lanesOf(scene as never, pool)).toEqual([second, first]);
    expect(pose(scene, 't')).toMatchObject({ y: 30 });
    expect(pose(scene, 's')).toMatchObject({ y: 150 });
  });

  it('release every lane\'s members when released', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 30, width: 40, height: 20 }, first);
    releaseMembers(scene as never, pool);
    expect(scene.get(pool as NodeId)).toBeUndefined();
    expect(parentOf(scene, 's')).toBe(null);
  });

  it('release a container stored in a pool outside its lanes into the pool, whatever its lanes hold', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const box = build(scene, 'container', { x: 600, y: 0, width: 200, height: 150 });
    scene.move(box as NodeId, pool as NodeId);
    shape(scene, 'm', { x: 650, y: 60, width: 40, height: 20 }, box);
    scene.setLocked(lanesOf(scene as never, pool)[0]!, true);
    expect(canReleaseMembers(scene as never, box)).toBe(true);
    releaseMembers(scene as never, box);
    expect(parentOf(scene, 'm')).toBe(pool);
  });

  it('keep what a pool holds outside its lanes when released', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    shape(scene, 'loose', { x: 100, y: 30, width: 40, height: 20 }, pool);
    const at = pose(scene, 'loose');
    releaseMembers(scene as never, pool);
    expect(scene.get(pool as NodeId)).toBeUndefined();
    expect(parentOf(scene, 'loose')).toBe(null);
    expect(pose(scene, 'loose')).toEqual(at);
  });

  it('release a lane\'s members above the pool it stays in, so they are not drawn under its fill', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 30, width: 40, height: 20 }, first);
    releaseMembers(scene as never, first!);
    expect(scene.get(pool as NodeId)).toBeDefined();
    expect(scene.roots).toEqual([pool, 's']);
  });

  it('keep a lane whose release would move a locked member of a lane after it', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const [first, second] = lanesOf(scene as never, pool);
    shape(scene, 's', { x: 100, y: 150, width: 40, height: 20 }, second);
    shape(scene, 't', { x: 100, y: 30, width: 40, height: 20 }, first);
    scene.setLocked('s' as NodeId, true);
    expect(canReleaseMembers(scene as never, first!)).toBe(false);
    // Nothing after the last lane moves when it goes.
    scene.setLocked('s' as NodeId, false);
    scene.setLocked('t' as NodeId, true);
    expect(canReleaseMembers(scene as never, second!)).toBe(true);
  });

  it('round-trip through toJSON with their layouts', () => {
    const scene = makeScene();
    const pool = build(scene, 'pool-rows', { x: 0, y: 0, width: 480, height: 240 });
    const back = loadScene(JSON.parse(JSON.stringify(scene.toJSON())), { registry: withDiagramRegistry() });
    expect(back.layoutOf(pool as NodeId)).toBe(scene.layoutOf(pool as NodeId));
  });
});

describe('ContainerStencil', () => {
  it('takes lanes and an axis for a pool alone', () => {
    const size = { width: 100, height: 80 };
    const pool: ContainerStencil = { id: 'p', label: 'P', role: 'pool', axis: 'x', lanes: ['A'], size };
    // @ts-expect-error a plain container has no lanes
    const lanes: ContainerStencil = { id: 'c', label: 'C', role: 'container', lanes: ['A'], size };
    // @ts-expect-error a plain container stacks nothing
    const axis: ContainerStencil = { id: 'c', label: 'C', role: 'container', axis: 'x', size };
    const loose = { id: 'c', label: 'C', role: 'container' as const, lanes: ['A'], size };
    // @ts-expect-error a value held in a variable first is refused too
    const held: ContainerStencil = loose;
    expect([pool, lanes, axis, held].map((s) => s.role)).toEqual(['pool', 'container', 'container', 'container']);
  });
});

describe('lanesOf', () => {
  /** A pool of rows with no layout, so its lanes sit where they are put. */
  function unstacked(lanes: Record<string, RectPose>): Scene {
    const scene = makeScene();
    const region = (role: string) => ({ diagram: { outline: 'rect', container: { role, header: { side: 'left', size: 32 } } } });
    scene.add({ id: 'pool' as NodeId, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 480, height: 400 }, data: region('pool') });
    for (const [id, at] of Object.entries(lanes)) {
      scene.add({ id: id as NodeId, kind: 'mark', layer: 'main', parent: 'pool' as NodeId, pose: at, data: region('lane') });
    }
    return scene;
  }

  it('declines adding a lane when the pool has no layout', () => {
    const scene = unstacked({ lane: { x: 32, y: 20, width: 448, height: 120 } });
    expect(canAddLane(scene as never, 'pool')).toBe(false);
    expect(addLane(scene as never, 'pool')).toBeNull();
    const controls = createLaneAffordance(scene as never).regions({} as never, { x: 0, y: 0, scale: { x: 1, y: 1 } });
    expect(controls.map((control) => control.id)).not.toContain('pool:add-lane');
    expect(lanesOf(scene as never, 'pool')).toEqual(['lane']);
  });

  it('releases a lane in a layout-free pool past a locked offset lane', () => {
    const scene = unstacked({
      first: { x: 32, y: 20, width: 448, height: 120 },
      last: { x: 32, y: 200, width: 448, height: 120 },
    });
    const first = 'first' as NodeId;
    scene.setLocked(first, true);
    const before = scene.get(first)!.pose;
    expect(laneResizeLocked(scene as never, poolLanesOf(scene as never, 'pool')!, 1)).toBe(false);
    expect(canReleaseMembers(scene as never, 'last')).toBe(true);
    releaseMembers(scene as never, 'last');
    expect(lanesOf(scene as never, 'pool')).toEqual([first]);
    expect(scene.get(first)!.pose).toEqual(before);
  });

  it('orders lanes by their middles along the stack, as the pool lays them out', () => {
    const scene = unstacked({
      wide: { x: 32, y: 180, width: 448, height: 120 },
      thin: { x: 32, y: 200, width: 448, height: 40 },
    });
    expect(lanesOf(scene as never, 'pool')).toEqual(['thin', 'wide']);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { boundsOfPath, linePath, type Path } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { asNodeId, type NodeId, type Node, type RectPose } from 'core/scene/types';
import { buildSceneLayer } from '../sceneSlot/buildSceneLayer';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { registerNodeShape, type NodeShapeEntry } from '../shapeTrait/NodeShape';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { ghostCommands, sceneGhostCtx, type GhostNode } from './ghostTree';
import { createLodState, type LodPicksByView } from '../lod/lodState';
import { OUTPUT_GRID_KEY } from 'core/scene/poseWrites/outputGrid';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { scenePaintPathOf } from '../nodeDraw/derivedPath';
import { scenePickSource } from '../picking/scenePickSource';
import { ghostPathReader } from './ghostPaths';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';

type N = Node<null, 'back' | 'front', RectPose>;
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const box = (width: number): RectPose => ({ x: 0, y: 0, width, height: 10 });

const drawOne = vi.fn((node: { id: string }, _pose: RectPose, _view: unknown, ctx?: { rung?: string }): DrawCommand[] => [{
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color: `${node.id}:${ctx?.rung ?? 'only'}` } },
}]);

const groupsIn = (cmds: readonly DrawCommand[]): GroupDrawCommand[] =>
  cmds.flatMap((c) => (c.kind === 'group' ? [c as GroupDrawCommand, ...groupsIn((c as GroupDrawCommand).children)] : []));
const paintsIn = (cmds: readonly DrawCommand[]): string[] => cmds.flatMap((c) =>
  (c.kind === 'group' ? paintsIn((c as GroupDrawCommand).children) : [(c as unknown as { fill: { paint: { color: string } } }).fill.paint.color]));

/** A group on `back`, drawn as its box below 20 px, holding a mark on `front`. */
function scenario() {
  const scene = createScene<null, 'back' | 'front', RectPose>({ systemLayers: [{ id: 'back' }, { id: 'front' }] });
  const g = scene.add({ kind: 'group', layer: 'back', pose: box(100), data: null, lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 20 }] } as never);
  const k = scene.add({ kind: 'mark', layer: 'front', pose: box(5), data: null, parent: g });
  const lodState = createLodState();
  const slot = wireSceneSlotToScene({ drawOne: drawOne as never }, scene, undefined, undefined, lodState);
  const ghost = (width: number): GhostNode<N, RectPose> => ({
    node: scene.get(g)!, pose: box(width), localPose: box(width), dependencyChildren: [k],
    children: [{ node: scene.get(k)!, pose: box(5), localPose: box(5), dependencyChildren: [], children: [] }],
  });
  const drawAll = (roots: GhostNode<N, RectPose>[], data?: unknown, departed?: LodPicksByView) => ghostCommands(roots, slot, sceneGhostCtx(scene, slot, { data, view: VIEW, dpr: 1 }, () => [], departed));
  return { g, k, lodState, ghost, drawAll, draw: (width: number) => drawAll([ghost(width)]) };
}

describe('ghostCommands', () => {
  it('stacks a ghost by scene layer, as the scene does', () => {
    const { g, k, ghost, drawAll } = scenario();
    const { children: [mark], ...group } = ghost(100);
    const out = drawAll([mark!, { ...group, children: [] }]);
    expect(out).toHaveLength(2);
    expect(paintsIn(out)).toEqual([`${g}:full`, `${k}:only`]);
  });

  it('stacks ghosts in the drawing view’s layer order', () => {
    const { g, k, ghost, drawAll } = scenario();
    const { children: [mark], ...group } = ghost(100);
    const data = { getChromeState: () => ({ layerRank: (id: string) => id === 'front' ? 0 : 1 }) };
    expect(paintsIn(drawAll([mark!, { ...group, children: [] }], data))).toEqual([`${k}:only`, `${g}:full`]);
  });

  it.each(['both', 'one', 'removed'])('resolves a connector with %s endpoints in the ghost', (which) => {
    const scene = createScene<null, 'back', RectPose>({ systemLayers: [{ id: 'back' }] });
    const a = scene.add({ kind: 'mark', layer: 'back', pose: box(10), data: null });
    const b = scene.add({ kind: 'mark', layer: 'back', pose: { ...box(10), x: 20 }, data: null });
    const edge = scene.add({
      kind: 'mark', layer: 'back', parent: null, pose: box(10), data: null, dependsOn: [a, b],
      derivePath: (_node, deps) => {
        const [first, second] = deps;
        return first && second ? linePath(first.pose, second.pose) : null;
      },
    } as Omit<Node<null, 'back', RectPose>, 'id'>);
    let path: Path | null | undefined;
    const slot = wireSceneSlotToScene({ drawOne(node, _pose, _view, ctx) {
      if (node.id === edge) path = ctx?.derivedPath;
      return [];
    } }, scene);
    const ghost = (id: NodeId, pose: RectPose) => ({
      node: scene.get(id)!, pose, localPose: pose, dependencyChildren: [], children: [],
    });
    const roots = [ghost(a, { ...box(10), x: -10 })];
    if (which !== 'one') roots.push(ghost(b, { ...box(10), x: 60 }));
    roots.push(ghost(edge, box(10)));
    if (which === 'removed') { scene.remove(edge); scene.remove(a); scene.remove(b); }
    ghostCommands(roots, slot, sceneGhostCtx(scene, slot, { data: null, view: VIEW, dpr: 1 }, () => []));
    expect(path && boundsOfPath(path)).toMatchObject({ x: -10, width: which === 'one' ? 30 : 70 });
  });

  it('gives nothing it draws a pick id', () => {
    expect(groupsIn(scenario().draw(100)).some((c) => c.pickId !== undefined)).toBe(false);
  });

  it('uses the departure snapshot after the view’s walk forgets a group', () => {
    const { g, lodState, drawAll, ghost } = scenario();
    const view = lodState.within!('detail');
    for (const state of [lodState, view]) {
      const walk = state.begin('scene:back');
      walk.record(g, { rung: 'box', skip: true });
      walk.end();
    }
    const snapshot = lodState.snapshotPicks!([g]);
    for (const state of [lodState, view]) {
      state.begin('scene:back').end();
      expect(state.rungOf(g)).toBeUndefined();
    }
    expect(paintsIn(drawAll([ghost(20.5)], undefined, snapshot))).toEqual([`${g}:box`]);
    expect(paintsIn(drawAll([ghost(20.5)], { viewId: 'detail' }, snapshot))).toEqual([`${g}:box`]);
  });

  it('keeps the rung the view last drew a node at, and records none', () => {
    const { g, lodState, draw } = scenario();
    // Just past the threshold: in full afresh, and still a box for a view that last drew it as one.
    expect(paintsIn(draw(20.5))).toContain(`${g}:full`);
    const walk = lodState.begin('scene:back');
    walk.record(g, { rung: 'box', skip: true });
    walk.end();
    expect(paintsIn(draw(20.5))).toEqual([`${g}:box`]);
    draw(100);
    expect(lodState.rungOf(g)).toBe('box');
    expect(lodState.size()).toBe(1);
  });
});

describe('a ghost of a group whose kind declares a ladder', () => {
  const keys: (object | undefined)[] = [];
  /** Draws a chart as a summary below 50 px, keeping whichever of its marks is selected. */
  const CHART: NodeShapeEntry = {
    id: 'test:ghost-chart',
    matches: (n) => (n.data as { chart?: boolean } | null)?.chart === true,
    paint: () => [],
    ladder: {
      rungs: [
        {
          id: 'summary', fromPx: 0, children: 'skip',
          keeps: (_node, children, { selected }) => children.filter((id) => selected.includes(id)),
          paint: (_node, _pose, ctx) => { keys.push(ctx?.viewKey); return [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } }]; },
        },
        { id: 'full', fromPx: 50 },
      ],
    },
  };
  let dispose = () => {};
  afterEach(() => { dispose(); keys.length = 0; });

  function chart() {
    dispose = registerNodeShape(CHART);
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const pose = { x: 0, y: 0, width: 20, height: 20 };
    scene.add({ id: asNodeId('chart'), kind: 'group', layer: 'main', pose, data: { chart: true } });
    for (const id of ['a', 'b']) scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', parent: asNodeId('chart'), pose, data: {} });
    const state = createLodState();
    const seen: string[] = [];
    const paint = (node: never, p: never, v: never, ctx: never) => { seen.push((node as { id: string }).id); return defaultDrawOne(node, p, v, ctx); };
    const wired = wireSceneSlotToScene({ drawOne: paint as never, cache: true }, scene, undefined, undefined, state);
    const envelope = (selection: string[]) => ({ viewId: null, getChromeState: () => ({ selection }) });
    const layer = buildSceneLayer(wired as never, sceneToAdapter(scene) as never, undefined, () => null, { id: 'scene:main', forLayer: 'main' });
    type ChartNode = NonNullable<ReturnType<typeof scene.get>>;
    const leaf = (id: string): GhostNode<ChartNode, RectPose> => ({ node: scene.get(asNodeId(id))!, pose, localPose: pose, dependencyChildren: scene.childrenOf(asNodeId(id)), children: [] });
    return {
      state,
      drawn: (selection: string[]) => { seen.length = 0; layer.draw(envelope(selection), VIEW, { width: 100, height: 100, dpr: 1 }); return [...seen]; },
      ghosted: (selection: string[]) => {
        seen.length = 0;
        const root: GhostNode<ChartNode, RectPose> = { ...leaf('chart'), children: [leaf('a'), leaf('b')] };
        ghostCommands([root], wired, sceneGhostCtx(scene, wired, { data: envelope(selection), view: VIEW, dpr: 1 }, () => []));
        return [...seen];
      },
    };
  }

  it('draws what the view has selected in it, as the view does', () => {
    const { drawn, ghosted } = chart();
    expect(ghosted([])).toEqual(['chart']);
    expect(ghosted(['b'])).toEqual(drawn(['b']));
    expect(ghosted(['b'])).toEqual(['chart', 'b']);
  });

  it('hands its rung the key the view’s own walk hands, and records nothing', () => {
    const { drawn, ghosted, state } = chart();
    drawn([]);
    const before = state.size();
    ghosted([]);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBeDefined();
    expect(keys[1]).toBe(keys[0]);
    expect(state.size()).toBe(before);
  });
});

it('reads a ghost through a scene-only derived dependency and snaps dependency poses to the output grid', () => {
  const scene = createScene<{ snap?: true }, 'back', RectPose>({
    systemLayers: [{ id: 'back' }],
    doc: { [OUTPUT_GRID_KEY]: { pitch: 1, origin: { x: 0, y: 0 } } },
    quantize: {
      drawn: ({ pose, data }, grid) => data.snap ? { ...pose, x: Math.round(pose.x / grid.pitch) * grid.pitch } : pose,
    },
  });
  const mark = scene.add({ kind: 'mark', layer: 'back', pose: { ...box(10), x: 10.4 }, data: { snap: true } });
  const through = scene.add({
    kind: 'mark', layer: 'back', pose: box(10), data: {}, dependsOn: [mark],
    derivePath: (_node, [dep]) => dep ? linePath(dep.pose, { x: 50, y: 0 }) : null,
  });
  const edge = scene.add({
    kind: 'mark', layer: 'back', pose: box(10), data: {}, dependsOn: [through],
    derivePath: (_node, [dep]) => dep?.path ?? null,
  });
  const slot = wireSceneSlotToScene({ drawOne: () => [] }, scene);
  const ghost = (id: NodeId, pose: RectPose) => ({
    node: scene.get(id)!, pose, localPose: pose, dependencyChildren: [], children: [],
  });
  const wire = ghost(edge, box(10));
  const endpointX = (path: Path | null | undefined) => path && boundsOfPath(path).x;
  const committed = () => slot.derivedPathOf!(wire.node, wire.pose);
  expect(endpointX(committed())).toBe(10);
  expect(endpointX(scenePickSource(scene).derivedPathOf!(wire.node))).toBe(10);
  expect(endpointX(ghostPathReader(scene, slot, [wire])(wire.node, wire.pose))).toBe(10);
  const moved = ghost(mark, { ...box(10), x: 14.4 });
  const read = ghostPathReader(scene, slot, [wire, moved]);
  expect(endpointX(read(wire.node, wire.pose))).toBe(14);
  scene.doc.set(OUTPUT_GRID_KEY, { pitch: 3, origin: { x: 0, y: 0 } });
  expect(endpointX(committed())).toBe(9);
  expect(endpointX(read(wire.node, wire.pose))).toBe(15);
});

it('keeps dependency children outside a ghost paint walk', () => {
  const scene = createScene<null, 'back', RectPose>({ systemLayers: [{ id: 'back' }] });
  const group = scene.add({
    kind: 'group', layer: 'back', pose: box(10), data: null, dependsOn: 'children',
    derivePath: (_node, [first, second]) => first && second ? linePath(first.pose, second.pose) : null,
  });
  const addOperand = (x: number) => scene.add({
    kind: 'mark', layer: 'back', parent: group, pose: { ...box(10), x }, data: null,
  });
  const children = [addOperand(10), addOperand(20)];
  const node = scene.get(group)!;
  const slot = wireSceneSlotToScene({ drawOne: () => [] }, scene);
  const ghost = { node, pose: node.pose, localPose: node.pose, children: [], dependencyChildren: children };
  const read = ghostPathReader(scene, slot, [ghost]);
  expect(read(node, node.pose)).toEqual(linePath({ x: 10, y: 0 }, { x: 20, y: 0 }));
});

it('uses the shown local rotation when placing a derived ghost outline', () => {
  const scene = createScene<null, 'back', RectPose>({
    systemLayers: [{ id: 'back' }], composition: RIGID_POSE_COMPOSITION,
  });
  const operand = scene.add({ kind: 'mark', layer: 'back', pose: box(10), data: null });
  const path = linePath({ x: 0, y: 0 }, { x: 10, y: 3 });
  const target = scene.add({
    kind: 'mark', layer: 'back', pose: box(10), data: null, dependsOn: [operand],
    derivePath: () => path,
  });
  const node = scene.get(target)!;
  const pose = { ...node.pose, rotation: Math.PI / 2 };
  const slot = wireSceneSlotToScene({ drawOne: () => [] }, scene);
  const ghost = { node, pose, localPose: pose, children: [], dependencyChildren: [] };
  const read = ghostPathReader(scene, slot, [ghost])(node, pose);
  scene.setPose(target, pose);
  expect(read).toEqual(scenePaintPathOf(scene)(scene.get(target)!, pose));
});

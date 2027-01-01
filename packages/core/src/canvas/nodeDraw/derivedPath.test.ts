import { describe, it, expect, vi } from 'vitest';
import { resolveDerivedPath, sceneDepLookup, sceneDerivedPathOf, withDerivedPaths } from './derivedPath';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { defaultDrawOne } from './defaultDrawOne';
import {
  findNodeShape, findShapeSilhouette, shapeCoversPoint, type NodePaintCtx,
} from '../shapeTrait/NodeShape';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { planPixelRender } from '../headless/renderSceneToPixels';
import { createScene } from 'core/scene/scene';
import { asNodeId, type DerivedDep, type Node, type NodeId, type RectPose } from 'core/scene/types';
import { type Path, linePath } from '@weasel-js/geom';
import type { Paint, Fill } from '@weasel-js/paint';
import type { View } from 'core/viewport/view';
import type { DrawCommand } from '@weasel-js/renderer';

/** No node in these fixtures uses `dependsOn: 'children'`. */
const NO_CHILDREN = (): readonly NodeId[] => [];

const pose = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

type DerivePath = (
  node: Node<unknown, string, RectPose>,
  deps: readonly (DerivedDep<RectPose> | undefined)[],
) => Path | null;

/** A dependency as the derive callbacks now receive it. The node is a
 *  stand-in — nothing in these fixtures reads it — but one per pose object,
 *  because `resolveDerivedPath` compares the identity it was handed and a real
 *  lookup answers a stable node per id. */
const standIns = new WeakMap<RectPose, object>();
const dep = (p: RectPose | undefined): DerivedDep<RectPose> | undefined => {
  if (p === undefined) return undefined;
  let node = standIns.get(p);
  if (node === undefined) { node = {}; standIns.set(p, node); }
  return { node: node as never, pose: p, path: null };
};

type Data = { label?: string; stroke?: { paint: { color: string }; width: number } };
type GradientData = { fill: Fill };

function makeNode(derivePath: DerivePath): Node<Data, 'main', RectPose> {
  return {
    id: asNodeId('edge'),
    kind: 'mark',
    layer: 'main',
    data: {},
    parent: null,
    pose: pose(0),
    dependsOn: [asNodeId('a'), asNodeId('b')],
    derivePath,
  };
}

/** A scene holding two anchors and an edge deriving a line between them.
 *  `derivePath` reads the dependency poses it is handed, never the scene. */
function makeEdgeScene() {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: pose(0), data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: pose(100), data: {} });
  const derivePath: DerivePath = (_node, deps) => {
    const from = deps[0]?.pose;
    const to = deps[1]?.pose;
    if (!from || !to) return null;
    return linePath({ x: from.x, y: from.y }, { x: to.x, y: to.y });
  };
  const edge = scene.add({
    kind: 'mark',
    layer: 'main',
    pose: pose(0),
    data: { stroke: { paint: { color: '#000' }, width: 1 } },
    dependsOn: [a, b],
    derivePath,
  });
  return { scene, a, b, edge };
}

/** A `drawOne` that records its arguments and paints nothing. */
function spyDrawOne() {
  return vi.fn((
    _node: Node<Data, 'main', RectPose>,
    _pose: RectPose,
    _view: View,
    _ctx?: NodePaintCtx,
  ): DrawCommand[] => []);
}

/** Every `path` command in a DrawCommand tree, depth-first. */
function pathCommands(cmds: readonly DrawCommand[]): { kind: 'path'; path: Path }[] {
  const out: { kind: 'path'; path: Path }[] = [];
  for (const cmd of cmds) {
    if (cmd.kind === 'path') out.push(cmd as { kind: 'path'; path: Path });
    else if (cmd.kind === 'group') out.push(...pathCommands(cmd.children));
  }
  return out;
}

/** The poses of the dependencies `derivePath` was last handed. */
const handedPoses = (derivePath: { mock: { calls: unknown[][] } }): unknown[] =>
  (derivePath.mock.calls.at(-1)![1] as ({ pose: unknown } | undefined)[]).map((d) => d?.pose);

describe('resolveDerivedPath', () => {
  it('returns null for a node that derives from nothing', () => {
    const plain: Node<Data, 'main', RectPose> = {
      id: asNodeId('n'), kind: 'mark', layer: 'main', data: {}, parent: null, pose: pose(0),
    };
    expect(resolveDerivedPath(plain, () => undefined, NO_CHILDREN)).toBeNull();
  });

  it('calls derivePath with dependency poses in dependsOn order', () => {
    const derivePath = vi.fn(() => linePath({ x: 0, y: 0 }, { x: 1, y: 1 }));
    const node = makeNode(derivePath);
    const poses = new Map([[asNodeId('a'), pose(0)], [asNodeId('b'), pose(100)]]);
    resolveDerivedPath(node, (id) => dep(poses.get(id)), NO_CHILDREN);
    expect(handedPoses(derivePath)).toEqual([pose(0), pose(100)]);
  });

  it('passes undefined for a dependency that no longer resolves', () => {
    const derivePath = vi.fn(() => null);
    const node = makeNode(derivePath);
    const poses = new Map([[asNodeId('a'), pose(0)]]);
    resolveDerivedPath(node, (id) => dep(poses.get(id)), NO_CHILDREN);
    expect(handedPoses(derivePath)).toEqual([pose(0), undefined]);
  });

  it('memoizes — a second call with unchanged poses does not re-derivePath', () => {
    const derivePath = vi.fn(() => linePath({ x: 0, y: 0 }, { x: 1, y: 1 }));
    const node = makeNode(derivePath);
    const poses = new Map([[asNodeId('a'), pose(0)], [asNodeId('b'), pose(100)]]);
    const lookup = (id: NodeId) => dep(poses.get(id));
    resolveDerivedPath(node, lookup, NO_CHILDREN);
    resolveDerivedPath(node, lookup, NO_CHILDREN);
    expect(derivePath).toHaveBeenCalledTimes(1);
  });

  it('re-derives once the scene drops the node\'s pose-keyed memo slots', async () => {
    const { dropPoseKeyedMemoSlots } = await import('core/scene/nodeState/nodeMemo');
    const derivePath = vi.fn(() => linePath({ x: 0, y: 0 }, { x: 1, y: 1 }));
    const node = makeNode(derivePath);
    const poses = new Map([[asNodeId('a'), pose(0)], [asNodeId('b'), pose(100)]]);
    const lookup = (id: NodeId) => dep(poses.get(id));
    resolveDerivedPath(node, lookup, NO_CHILDREN);
    dropPoseKeyedMemoSlots(node);
    resolveDerivedPath(node, lookup, NO_CHILDREN);
    expect(derivePath).toHaveBeenCalledTimes(2);
  });
});

describe('sceneDepLookup', () => {
  it('reads the node\'s pose', () => {
    const { scene, a } = makeEdgeScene();
    expect(sceneDepLookup(scene)(a)!.pose).toEqual(pose(0));
  });

  it('hands over the dependency node itself, not only its box', () => {
    const { scene, a } = makeEdgeScene();
    expect(sceneDepLookup(scene)(a)!.node).toBe(scene.get(a));
  });

  it('prefers an ephemeral pose override over the document pose', () => {
    const { scene, a } = makeEdgeScene();
    scene.overrides.set(a, { pose: pose(42) });
    expect(sceneDepLookup(scene)(a)!.pose).toEqual(pose(42));
  });

  it('returns undefined for an id the scene no longer holds', () => {
    const { scene } = makeEdgeScene();
    expect(sceneDepLookup(scene)(asNodeId('gone'))).toBeUndefined();
  });
});

describe('withDerivedPaths', () => {
  it('hands the resolved path to the wrapped drawOne', () => {
    const { scene, edge } = makeEdgeScene();
    const drawOne = spyDrawOne();
    const node = scene.get(edge)!;
    withDerivedPaths(scene, drawOne)(node, node.pose, VIEW);
    expect(drawOne.mock.calls[0][3]?.derivedPath)
      .toEqual(linePath({ x: 0, y: 0 }, { x: 100, y: 0 }));
  });

  it('forwards node, pose and view unchanged', () => {
    const { scene, a } = makeEdgeScene();
    const drawOne = spyDrawOne();
    const node = scene.get(a)!;
    withDerivedPaths(scene, drawOne)(node, node.pose, VIEW);
    expect(drawOne.mock.calls[0].slice(0, 3)).toEqual([node, node.pose, VIEW]);
  });

  it('merges the caller\'s ctx rather than replacing it', () => {
    const { scene, edge } = makeEdgeScene();
    const drawOne = spyDrawOne();
    const node = scene.get(edge)!;
    const resolveImage = () => undefined;
    withDerivedPaths(scene, drawOne)(node, node.pose, VIEW, { resolveImage });
    expect(drawOne.mock.calls[0][3]?.resolveImage).toBe(resolveImage);
  });

  it('hands a node that derives nothing the caller\'s own ctx object', () => {
    const { scene, a } = makeEdgeScene();
    const drawOne = spyDrawOne();
    const node = scene.get(a)!;
    const ctx: NodePaintCtx = { resolveImage: () => undefined };
    withDerivedPaths(scene, drawOne)(node, node.pose, VIEW, ctx);
    expect(drawOne.mock.calls[0][3]).toBe(ctx);
  });

  it('resolves against the moved dependency after a setPose', () => {
    const { scene, edge, b } = makeEdgeScene();
    const drawOne = spyDrawOne();
    const wrapped = withDerivedPaths(scene, drawOne);
    const node = scene.get(edge)!;
    wrapped(node, node.pose, VIEW);
    scene.setPose(b, pose(250));
    wrapped(scene.get(edge)!, node.pose, VIEW);
    expect(drawOne.mock.calls[1][3]?.derivedPath)
      .toEqual(linePath({ x: 0, y: 0 }, { x: 250, y: 0 }));
  });
});

describe('kit:derived painter', () => {
  it('claims a node with dependencies', () => {
    const node = makeNode(() => null);
    expect(findNodeShape(node)?.id).toBe('kit:derived');
  });

  it('leaves an ordinary node to the other painters', () => {
    const plain: Node<Data, 'main', RectPose> = {
      id: asNodeId('n2'), kind: 'mark', layer: 'main', data: {}, parent: null, pose: pose(0),
    };
    expect(findNodeShape(plain)?.id).toBe('kit:rect-fallback');
  });

  it('leaves a node carrying dependsOn but no derivePath to the other painters', () => {
    // The two fields are independent optionals, and claiming this node would
    // paint nothing at all where the same node without `dependsOn` draws.
    const inert: Node<Data, 'main', RectPose> = {
      id: asNodeId('inert'), kind: 'mark', layer: 'main', data: {}, parent: null,
      pose: pose(0), dependsOn: [asNodeId('a')],
    };
    expect(findNodeShape(inert)?.id).toBe('kit:rect-fallback');
  });

  it('paints a node with dependsOn but no derivePath exactly as it would without it', () => {
    const inert: Node<Data, 'main', RectPose> = {
      id: asNodeId('inert2'), kind: 'mark', layer: 'main', data: {}, parent: null,
      pose: pose(0), dependsOn: [asNodeId('a')],
    };
    const plain: Node<Data, 'main', RectPose> = {
      id: asNodeId('plain2'), kind: 'mark', layer: 'main', data: {}, parent: null,
      pose: pose(0),
    };
    expect(defaultDrawOne(inert, inert.pose, VIEW))
      .toEqual(defaultDrawOne(plain, plain.pose, VIEW));
  });

  it('a node whose derivePath key was missing at replay still paints', () => {
    // `kit:add` warns and restores the node without `derivePath`, keeping
    // `dependsOn`. Degrading to the authored appearance is what the warning
    // promises; disappearing is not.
    const connect: DerivePath = () => null;
    const authored = createScene<Data, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: { derivePath: { 'test:connect': connect } },
    });
    const dep = authored.add({ kind: 'mark', layer: 'main', pose: pose(0), data: {} });
    authored.add({
      id: asNodeId('edge-replay'), kind: 'mark', layer: 'main', pose: pose(0), data: {},
      dependsOn: [dep], derivePath: connect,
    });
    authored.undo();

    const replayed = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    replayed.loadState(authored.toJSON());
    replayed.restoreHistory(authored.serializeHistory());
    replayed.redo();

    const node = replayed.get(asNodeId('edge-replay'))!;
    expect(node.derivePath).toBeUndefined();
    expect(defaultDrawOne(node, node.pose, VIEW).length).toBeGreaterThan(0);
  });

  it('paints the derived path it is handed', () => {
    const node = makeNode(() => null);
    const path = linePath({ x: 0, y: 0 }, { x: 100, y: 0 });
    const cmds = defaultDrawOne(node, node.pose, VIEW, { derivedPath: path });
    expect(pathCommands(cmds).map((c) => c.path)).toEqual([path]);
  });

  it('maps a bounds gradient onto the derived path, not the node\'s pose', () => {
    // The pose is the zero-sized placeholder a derived edge carries; mapping
    // the gradient onto it would collapse both endpoints onto its origin.
    const node: Node<GradientData, 'main', RectPose> = {
      id: asNodeId('edge-grad'), kind: 'mark', layer: 'main', parent: null,
      pose: { x: 0, y: 0, width: 0, height: 0 },
      data: {
        fill: { paint: {
          kind: 'linear-gradient',
          from: { x: 0, y: 0 },
          to: { x: 1, y: 0 },
          stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
          units: 'bounds',
        } },
      },
      dependsOn: [asNodeId('a'), asNodeId('b')],
      derivePath: () => null,
    };
    const path = linePath({ x: 20, y: 0 }, { x: 120, y: 0 });
    const cmds = defaultDrawOne(node, node.pose, VIEW, { derivedPath: path });
    const fill = (cmds[0] as { fill: { paint: Extract<Paint, { kind: 'linear-gradient' }> } }).fill.paint;
    expect(fill.from).toEqual({ x: 20, y: 0 });
    expect(fill.to).toEqual({ x: 120, y: 0 });
  });

  it('paints nothing when the path is null — never a fallback rect', () => {
    const node = makeNode(() => null);
    expect(defaultDrawOne(node, node.pose, VIEW, { derivedPath: null })).toEqual([]);
  });
});

describe('the scene walks resolve derived geometry', () => {
  it('headless: buildSceneViewCommands paints the derived path', () => {
    const { scene } = makeEdgeScene();
    const cmds = buildSceneViewCommands(scene, VIEW, defaultDrawOne);
    expect(pathCommands(cmds)).toContainEqual(
      expect.objectContaining({ path: linePath({ x: 0, y: 0 }, { x: 100, y: 0 }) }),
    );
  });

  it('headless raster: the default drawOne keeps the walk\'s ctx while adding its own', () => {
    const { scene } = makeEdgeScene();
    const plan = planPixelRender({
      scene,
      sourceRect: { x: 0, y: 0, width: 200, height: 50 },
      scale: { x: 1, y: 1 },
      resolveImage: () => undefined,
    });
    expect(pathCommands(plan.commands)).toContainEqual(
      expect.objectContaining({ path: linePath({ x: 0, y: 0 }, { x: 100, y: 0 }) }),
    );
  });

  it('live: the scene-wired slot paints the derived path', () => {
    const { scene, edge } = makeEdgeScene();
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene);
    const node = scene.get(edge)!;
    const cmds = slot.drawOne(node, node.pose, VIEW);
    expect(pathCommands(cmds).map((c) => c.path)).toEqual([
      linePath({ x: 0, y: 0 }, { x: 100, y: 0 }),
    ]);
  });

  it('live: the scene-wired slot still composes override alpha with alphaFor', () => {
    const { scene, a } = makeEdgeScene();
    scene.overrides.set(a, { alpha: 0.5 });
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene, () => 0.4);
    expect(slot.alphaFor!(a)).toBeCloseTo(0.2);
  });
});

describe('the scene slot carries a derived container clip', () => {
  it('supplies derivedPathOf, so the live canvas clips what the headless walk does', () => {
    // `buildSceneViewCommands` resolves this itself for the headless walk.
    // `<Canvas>` cannot — it walks an adapter — so the slot has to carry it,
    // or a derived container clips off-screen and not on.
    const { scene, edge } = makeEdgeScene();
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne }, scene, () => 1);
    expect(slot.derivedPathOf!(scene.get(edge)! as never, pose(0)))
      .toEqual(linePath({ x: 0, y: 0 }, { x: 100, y: 0 }));
  });
});

describe('the scene slot derives against its own toPose', () => {
  /** Paints every node 7 lower than the scene stores it. */
  const lowered = (n: Node<Data, 'main', RectPose>): RectPose => ({ ...n.pose, y: n.pose.y + 7 });

  it('hands derivePath the dependency poses the slot paints them at', () => {
    const { scene, edge } = makeEdgeScene();
    const spy = spyDrawOne();
    const slot = wireSceneSlotToScene({ drawOne: spy, toPose: lowered }, scene);
    const node = scene.get(edge)!;
    slot.drawOne(node, lowered(node), VIEW);
    expect(spy.mock.calls[0][3]?.derivedPath).toEqual(linePath({ x: 0, y: 7 }, { x: 100, y: 7 }));
  });

  it('derives the clip the same way', () => {
    const { scene, edge } = makeEdgeScene();
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne, toPose: lowered }, scene);
    expect(slot.derivedPathOf!(scene.get(edge)!, pose(0)))
      .toEqual(linePath({ x: 0, y: 7 }, { x: 100, y: 7 }));
  });

  it('does not share a cached path with a reader that does not use it', () => {
    // The derived-path memo is keyed on the node and its pose, neither of
    // which a toPose changes — so the two readings need separate entries.
    const { scene, edge } = makeEdgeScene();
    const node = scene.get(edge)!;
    const plain = resolveDerivedPath(node, sceneDepLookup(scene), (id) => scene.childrenOf(id));
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne, toPose: lowered }, scene);
    expect(slot.derivedPathOf!(node, pose(0))).toEqual(linePath({ x: 0, y: 7 }, { x: 100, y: 7 }));
    expect(resolveDerivedPath(node, sceneDepLookup(scene), (id) => scene.childrenOf(id))).toBe(plain);
  });

  it('follows a toPose whose answer changed with no scene edit behind it', () => {
    // The scene pushes invalidation for edits it performs, and this is not
    // one: the slot's own offset moved. The resolver notices by comparing the
    // resolved poses against the ones it drew from.
    const { scene, edge } = makeEdgeScene();
    const offset = { y: 7 };
    const shifted = (n: Node<Data, 'main', RectPose>): RectPose => ({ ...n.pose, y: n.pose.y + offset.y });
    const slot = wireSceneSlotToScene({ drawOne: defaultDrawOne, toPose: shifted }, scene);
    const node = scene.get(edge)!;
    expect(slot.derivedPathOf!(node, pose(0))).toEqual(linePath({ x: 0, y: 7 }, { x: 100, y: 7 }));

    offset.y = 40;
    expect(slot.derivedPathOf!(node, pose(0))).toEqual(linePath({ x: 0, y: 40 }, { x: 100, y: 40 }));
  });
});

describe('picking a derived node', () => {
  /** The edge runs (0,0) → (100,0); its own pose is a 10×10 placeholder at
   *  the origin, which is why the pose AABB cannot answer for it. */
  function edgeParts() {
    const { scene, a, b, edge } = makeEdgeScene();
    const bare = scene.get(edge)!;
    const node = { ...bare, data: { stroke: { paint: { color: '#000' }, width: 1 } } as Data };
    const path = resolveDerivedPath(node, sceneDepLookup(scene), NO_CHILDREN)!;
    return { scene, a, b, edge, node, path };
  }

  it('reports the derived path as its silhouette', () => {
    const { node, path } = edgeParts();
    expect(findShapeSilhouette(node, node.pose, { derivedPath: path })).toEqual(path);
  });

  it('is grabbable along the line, far outside its own pose', () => {
    const { node, path } = edgeParts();
    expect(
      shapeCoversPoint(node, node.pose, 50, 0, { tolerance: 2, derivedPath: path }),
    ).toBe(true);
  });

  it('is not grabbable away from the line', () => {
    const { node, path } = edgeParts();
    expect(
      shapeCoversPoint(node, node.pose, 50, 30, { tolerance: 2, derivedPath: path }),
    ).toBe(false);
  });

  it('keeps memoizing a node that derives nothing', () => {
    // A scene answers no derived path for every ordinary node. If that counted as a reason to
    // bypass the silhouette memo, the whole scene would rebuild its silhouettes on every pointer move.
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const plain = scene.get(scene.add({ kind: 'mark', layer: 'main', pose: pose(0), data: {} }))!;
    const silhouette = () => findShapeSilhouette(plain, plain.pose, { derivedPath: sceneDerivedPathOf(scene)(plain) });
    const first = silhouette();
    expect(first).not.toBeNull();
    expect(silhouette()).toBe(first);
  });

  it('follows a dependency move rather than serving a stale silhouette', () => {
    const { scene, b, node } = edgeParts();
    const lookup = sceneDepLookup(scene);
    findShapeSilhouette(node, node.pose, {
      derivedPath: resolveDerivedPath(node, lookup, NO_CHILDREN),
    });

    scene.setPose(b, pose(40));

    const moved = resolveDerivedPath(scene.get(node.id)!, lookup, NO_CHILDREN);
    expect(findShapeSilhouette(node, node.pose, { derivedPath: moved }))
      .toEqual(linePath({ x: 0, y: 0 }, { x: 40, y: 0 }));
  });
});

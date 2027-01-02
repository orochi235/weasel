/**
 * The per-node painter/silhouette cache and, more importantly, when it lets go.
 *
 * A stale silhouette is a silent picking bug — the shape moves and the click
 * target stays behind — so the invalidation conditions matter more than the
 * hit rate. The cache rests on the scene mutating node objects in place while
 * *replacing* `pose` and `data` with new references, which is what the
 * `kit:setPose` / `kit:setData` ops do.
 */
import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  findNodeShape,
  findShapeSilhouette,
  registerNodeShape,
  _resetShapePaintersForTests,
  type NodeShapeEntry,
} from './NodeShape';
import type { Node } from 'core/scene/types';
import { createNodeShapes, nodeShapesOf } from './nodeShapeRegistry';
import { asNodeId } from 'core/scene/types';
import { createScene } from 'core/scene/scene';
import { booleanOfChildren } from 'core/scene/derived/booleanOfChildren';
import { derivedDepOf } from 'core/scene/posing/effectivePose';
import type { PathDrawCommand } from '@weasel-js/renderer';
import { PATH_M, PATH_L, PATH_Z, pathContainsPoint } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';

interface RectPose { x: number; y: number; width: number; height: number }

afterEach(() => {
  _resetShapePaintersForTests();
});

/** A node whose `pose` / `data` can be swapped the way the scene ops do:
 *  same object, new field references. */
function makeNode(data: unknown, pose: RectPose): Node<unknown, string, RectPose> {
  return {
    id: asNodeId('n'), kind: 'mark', layer: 'main', pose, data,
  } as unknown as Node<unknown, string, RectPose>;
}

const ELLIPSE = { shape: 'ellipse' };
const POSE: RectPose = { x: 0, y: 0, width: 100, height: 60 };

describe('painter match caching', () => {
  it('re-matches when a node stops, or starts, deriving its path', () => {
    const path = { kind: 'rect', x: 0, y: 0, width: 4, height: 4 };
    const node = makeNode({ path }, POSE) as Node<unknown, string, RectPose> & {
      dependsOn?: readonly string[]; derivePath?: unknown;
    };
    node.derivePath = () => null;
    node.dependsOn = [asNodeId('a'), asNodeId('b')];
    expect(findNodeShape(node)?.id).toBe('kit:derived');
    // What `scene.setDependsOn(id, undefined)` does: the field goes, `data` stays.
    delete node.dependsOn;
    expect(findNodeShape(node)?.id).toBe('kit:path');
    node.dependsOn = [asNodeId('a'), asNodeId('b')];
    expect(findNodeShape(node)?.id).toBe('kit:derived');
  });
});

describe('silhouette caching', () => {
  it('returns an identical path for repeated calls with the same pose', () => {
    const node = makeNode(ELLIPSE, POSE);
    const a = findShapeSilhouette(node, node.pose);
    const b = findShapeSilhouette(node, node.pose);
    // Same object, not merely an equal one — the point is that the second
    // call allocated nothing.
    expect(a).not.toBeNull();
    expect(b).toBe(a);
  });

  it('rebuilds when the pose reference changes', () => {
    const node = makeNode(ELLIPSE, POSE);
    const before = findShapeSilhouette(node, node.pose);
    (node as { pose: RectPose }).pose = { x: 500, y: 500, width: 100, height: 60 };
    const after = findShapeSilhouette(node, node.pose);
    expect(after).not.toBe(before);
    // And it describes the new position, not the old one.
    const coords = (after as { coords: Float32Array }).coords;
    expect(Math.min(...coords)).toBeGreaterThan(400);
  });

  it('rebuilds when the data reference changes', () => {
    // A star's silhouette depends on `points`, which lives in data, not pose.
    const node = makeNode({ shape: 'star', points: 5 }, POSE);
    const five = findShapeSilhouette(node, node.pose) as { commands: Uint8Array };
    (node as { data: unknown }).data = { shape: 'star', points: 9 };
    const nine = findShapeSilhouette(node, node.pose) as { commands: Uint8Array };
    expect(nine.commands.length).toBeGreaterThan(five.commands.length);
  });

  it('does not cache a preview pose over the node\'s own', () => {
    // Mid-drag the caller passes a ghost pose. That must not become the
    // answer for the node's real pose afterwards.
    const node = makeNode(ELLIPSE, POSE);
    const real = findShapeSilhouette(node, node.pose);
    const ghost = findShapeSilhouette(node, { x: 900, y: 900, width: 100, height: 60 });
    expect(ghost).not.toBe(real);
    const realAgain = findShapeSilhouette(node, node.pose);
    const coords = (realAgain as { coords: Float32Array }).coords;
    expect(Math.max(...coords)).toBeLessThan(400);
  });

  it('keeps separate entries per node', () => {
    const a = makeNode(ELLIPSE, POSE);
    const b = makeNode(ELLIPSE, { x: 300, y: 0, width: 100, height: 60 });
    const silA = findShapeSilhouette(a, a.pose);
    const silB = findShapeSilhouette(b, b.pose);
    expect(silB).not.toBe(silA);
    // Re-reading A still gets A's.
    expect(findShapeSilhouette(a, a.pose)).toBe(silA);
  });
});

describe('paint caching', () => {
  // The point of caching `paint` is not the command objects — it is the `Path`
  // inside them. `renderer/cache/cache.ts` memoizes tessellation as
  // `WeakMap<Path, Mesh>`, keyed on Path *identity*, so it only ever pays off
  // if the same Path object comes back frame after frame. `pathForShape` and
  // the non-identity branch of `pathInPoseBox` both allocate, which meant
  // that cache was consulted, missed and repopulated on every draw.
  function paintOf(node: Node<unknown, string, RectPose>, pose: RectPose): PathDrawCommand {
    const painter = findNodeShape(node);
    return painter!.paint(node, pose)[0] as PathDrawCommand;
  }

  it('kit:shape hands back the identical path object for an unchanged node', () => {
    const node = makeNode(ELLIPSE, POSE);
    const first = paintOf(node, node.pose);
    const second = paintOf(node, node.pose);
    expect(second.path).toBe(first.path);
  });

  it('kit:shape rebuilds the path when the pose reference changes', () => {
    const node = makeNode(ELLIPSE, POSE);
    const before = paintOf(node, node.pose);
    (node as { pose: RectPose }).pose = { x: 500, y: 500, width: 100, height: 60 };
    const after = paintOf(node, node.pose);
    expect(after.path).not.toBe(before.path);
    const coords = (after.path as { coords: Float32Array }).coords;
    expect(Math.min(...coords)).toBeGreaterThan(400);
  });

  it('kit:shape rebuilds when the data reference changes', () => {
    // Both the geometry (`points`) and the paint (`fill`) live in data.
    const node = makeNode({ shape: 'star', points: 5, fill: { paint: solid('#f00') } }, POSE);
    const five = paintOf(node, node.pose);
    expect(five.fill).toEqual({ paint: { color: '#f00' } });
    (node as { data: unknown }).data = { shape: 'star', points: 9, fill: { paint: solid('#0f0') } };
    const nine = paintOf(node, node.pose);
    expect((nine.path as { commands: Uint8Array }).commands.length)
      .toBeGreaterThan((five.path as { commands: Uint8Array }).commands.length);
    expect(nine.fill).toEqual({ paint: { color: '#0f0' } });
  });

  it('kit:path hands back the identical command for an unchanged node', () => {
    const path = { kind: 'polygon' as const, commands: new Uint8Array([PATH_M, PATH_L, PATH_Z]),
      coords: new Float32Array([0, 0, 10, 10]), fillRule: 'nonzero' as const };
    const node = makeNode({ path, fill: { paint: solid('#00f') } }, POSE);
    const first = paintOf(node, node.pose);
    const second = paintOf(node, node.pose);
    expect(second).toBe(first);
    expect(second.path).toBe(first.path);
  });

  it('does not memoize kit:image — its paint reads state the key cannot see', () => {
    // An async decode landing changes what `paint` returns with no change to
    // `data`, and `NodePaintCtx.resolveImage` (supplied by the headless
    // render path) is authoritative but absent from the key. Both make image
    // paint unsafe to cache under `(node, pose, data)`.
    const node = makeNode({ image: { src: 'x' } }, POSE);
    const painter = findNodeShape(node);
    expect(painter?.id).toBe('kit:image');
    const bmp = { width: 2, height: 2, close() {} } as unknown as ImageBitmap;
    const pending = painter!.paint(node, node.pose, { resolveImage: () => undefined });
    expect(pending[0].kind).toBe('path'); // placeholder outline
    const ready = painter!.paint(node, node.pose, { resolveImage: () => bmp });
    expect(ready[0]).toMatchObject({ kind: 'image', image: bmp });
  });
});

describe('painter caching', () => {
  it('does not re-run matches predicates for an unchanged node', () => {
    const matches = vi.fn(() => false);
    registerNodeShape({ id: 'test:never', matches, paint: () => [] } as NodeShapeEntry, {
      priority: 'high',
    });
    const node = makeNode(ELLIPSE, POSE);
    findNodeShape(node);
    const afterFirst = matches.mock.calls.length;
    expect(afterFirst).toBeGreaterThan(0);
    findNodeShape(node);
    findNodeShape(node);
    expect(matches.mock.calls.length).toBe(afterFirst);
  });

  it('re-runs matches when the node data changes', () => {
    const matches = vi.fn(() => false);
    registerNodeShape({ id: 'test:never', matches, paint: () => [] } as NodeShapeEntry, {
      priority: 'high',
    });
    const node = makeNode(ELLIPSE, POSE);
    findNodeShape(node);
    const afterFirst = matches.mock.calls.length;
    (node as { data: unknown }).data = { shape: 'star', points: 5 };
    findNodeShape(node);
    expect(matches.mock.calls.length).toBeGreaterThan(afterFirst);
  });

  it('invalidates when a painter is registered after the fact', () => {
    const node = makeNode(ELLIPSE, POSE);
    expect(findNodeShape(node)?.id).toBe('kit:shape');
    const dispose = registerNodeShape(
      {
        id: 'test:override',
        matches: () => true,
        paint: () => [],
        silhouette: () => ({ kind: 'rect', x: 7, y: 7, width: 1, height: 1 }),
      } as NodeShapeEntry,
      { priority: 'high' },
    );
    // A cache keyed only on (pose, data) would still be answering 'kit:shape'.
    expect(findNodeShape(node)?.id).toBe('test:override');
    expect(findShapeSilhouette(node, node.pose)).toMatchObject({ x: 7, y: 7 });
    dispose();
    expect(findNodeShape(node)?.id).toBe('kit:shape');
  });
});

describe('findNodeShape when an op changes kind', () => {
  it('matches the painter for the new kind though data is the same object', () => {
    const shapes = createNodeShapes();
    for (const kind of ['a', 'b']) {
      shapes.register({ id: `test:${kind}`, matches: (n: { kind?: string }) => n.kind === kind, paint: () => [] } as never);
    }
    const node = { id: asNodeId('n'), kind: 'a', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as unknown as Node<unknown, string, unknown>;
    expect(findNodeShape(node, shapes)?.id).toBe('test:a');
    (node as { kind: string }).kind = 'b';
    expect(findNodeShape(node, shapes)?.id).toBe('test:b');
  });
});

it('re-matches a painter when a scene moves the node to another layer', () => {
  const scene = createScene({ systemLayers: [{ id: 'draft' }, { id: 'final' }] });
  const id = scene.add({ kind: 'mark', layer: 'draft', pose: POSE, data: ELLIPSE });
  const matches = vi.fn((node: Node<unknown, string, unknown>) => node.layer === 'draft');
  registerNodeShape({ id: 'test:draft', matches, paint: () => [] } as NodeShapeEntry, { priority: 'high' });
  expect(findNodeShape(scene.get(id)!)?.id).toBe('test:draft');
  scene.setPose(id, { ...POSE, x: 25 });
  expect(findNodeShape(scene.get(id)!)?.id).toBe('test:draft');
  expect(matches).toHaveBeenCalledTimes(2);
  scene.setLayer(id, 'final');
  expect(findNodeShape(scene.get(id)!)?.id).not.toBe('test:draft');
});

it('selects a different custom painter after a resize crosses a pose threshold', () => {
  const shapes = createNodeShapes();
  shapes.register<unknown, RectPose>({
    id: 'wide',
    matches: (node) => node.pose.width > 110,
    paint: () => [],
  }, { priority: 'high' });
  const node = makeNode(ELLIPSE, POSE);
  expect(findNodeShape(node, shapes)?.id).toBe('kit:shape');
  (node as { pose: RectPose }).pose = { ...POSE, width: 120 };
  expect(findNodeShape(node, shapes)?.id).toBe('wide');
});


it.each(['operand', 'clip'] as const)('refreshes a Boolean %s when its painter’s geometry generation changes', (role) => {
  const scene = createScene<object, 'base' | 'clip' | 'main', RectPose>({
    systemLayers: [{ id: 'base' }, { id: 'clip', visible: false }, { id: 'main' }],
  });
  const spec = { layer: 'base', pose: { x: 0, y: 0, width: 20, height: 10 }, data: {} } as const;
  const boolean = scene.add({ ...spec, kind: 'group', dependsOn: 'children', derivePath: booleanOfChildren });
  const custom = role === 'operand'
    ? scene.add({ ...spec, kind: 'mark', parent: boolean })
    : scene.add({ ...spec, kind: 'group', parent: boolean, layer: 'clip', clip: 'outline' });
  if (role === 'clip') scene.add({ ...spec, kind: 'mark', parent: custom, layer: 'main' });
  let generation = 0;
  const drop = nodeShapesOf(scene).register({
    id: 'test:growing-silhouette',
    matches: (node) => node.id === custom,
    paint: () => [],
    geometryGeneration: () => generation,
    silhouette: () => ({ kind: 'rect', x: 0, y: 0, width: generation ? 20 : 10, height: 10 }),
  }, { priority: 'high' });
  try {
    const contains = () => {
      const path = derivedDepOf(scene, boolean)?.path;
      return path !== undefined && path !== null && pathContainsPoint(path, 15, 5);
    };
    expect(contains()).toBe(false);
    generation++;
    expect(contains()).toBe(true);
  } finally {
    drop();
  }
});
it('keeps path poses and unsupported poses in separate painter categories', () => {
  const path = { kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]), coords: new Float32Array([0, 0, 4, 0, 4, 4]) };
  const other = { z: 0 };
  for (const [first, second] of [[path, other], [other, path]]) {
    const node = makeNode({}, POSE) as Node<unknown, string, unknown>;
    for (const pose of [first, second]) {
      (node as { pose: unknown }).pose = pose;
      expect(findNodeShape(node)?.id).toBe(pose === path ? 'kit:path-pose' : undefined);
    }
  }
});
it('retries a silhouette rebuild when its painter throws', () => {
  const shapes = createNodeShapes();
  const node = makeNode({}, POSE);
  const next = { kind: 'rect' as const, x: 2, y: 2, width: 5, height: 5 };
  let generation = 0;
  let fail = false;
  shapes.register({
    id: 'varying',
    matches: () => true,
    paint: () => [],
    geometryGeneration: () => generation,
    silhouette: () => {
      if (fail) throw new Error('outline unavailable');
      return generation === 0 ? { kind: 'rect', ...POSE } : next;
    },
  }, { priority: 'high' });
  findShapeSilhouette(node, POSE, { shapes });
  generation++;
  fail = true;
  expect(() => findShapeSilhouette(node, POSE, { shapes })).toThrow('outline unavailable');
  fail = false;
  expect(findShapeSilhouette(node, POSE, { shapes })).toEqual(next);
});
it.each([false, true])('rebuilds a preview silhouette after the winning painter changes (varying: %s)', (varying) => {
  const shapes = createNodeShapes();
  const node = makeNode({}, POSE);
  const preview = { ...POSE, x: 50 };
  const silhouette = { kind: 'rect' as const, x: 2, y: 2, width: 5, height: 5 };
  shapes.register<unknown, RectPose>({
    id: 'wide',
    matches: (candidate) => candidate.pose.width >= 100,
    paint: () => [],
    silhouette: () => silhouette,
    ...(varying ? { geometryGeneration: () => 0 } : {}),
  }, { priority: 'high' });
  if (varying) {
    shapes.register({
      id: 'other-varying',
      matches: () => true,
      paint: () => [],
      geometryGeneration: () => 0,
      silhouette: (_node, pose) => ({ kind: 'rect', ...(pose as RectPose) }),
    }, { priority: 'high' });
  }
  expect(findShapeSilhouette(node, preview, { shapes })).toEqual(silhouette);
  (node as { pose: RectPose }).pose = { ...POSE, width: 20 };
  expect(findShapeSilhouette(node, preview, { shapes })).toEqual({ kind: 'rect', ...preview });
  (node as { pose: RectPose }).pose = POSE;
  expect(findShapeSilhouette(node, preview, { shapes })).toEqual(silhouette);
});

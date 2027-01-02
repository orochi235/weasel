import { INHERIT, solid } from '@weasel-js/paint';
import { pathFromParts } from 'core/scene/derived/derivedParts';
/**
 * A derived node's pose is a placeholder; marquee and lasso test the path it
 * derives, the way the point query does.
 */
import { describe, it, expect } from 'vitest';
import { linePath, pathFromD, type Path } from '@weasel-js/geom';
import { hitTestRect, hitTestLassoPolygon } from './hitTestArea';
import { nodeShapesOf, shapeCoversPoint } from '../shapeTrait/NodeShape';
import { createScene } from 'core/scene/scene';
import type { Scene, NodeId } from 'core/scene/types';

type P = { x: number; y: number; width: number; height: number; rotation?: number };
const box = (x: number, y: number): P => ({ x, y, width: 10, height: 10 });

function edgeScene(
  derive: (from: P, to: P) => Path = (from, to) => linePath({ x: from.x, y: from.y }, { x: to.x, y: to.y }),
  parent?: NodeId,
  edgePose: P = { x: 0, y: 0, width: 0, height: 0 },
): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'default', P>({
    systemLayers: [{ id: 'default' }],
    initial: [
      ...(parent ? [{
        id: parent, kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
        clipFromPose: () => ({ kind: 'rect', x: 0, y: 490, width: 150, height: 30 }),
      }] : []),
      { id: 'a' as NodeId, kind: 'mark', layer: 'default', pose: box(0, 500), data: {} },
      { id: 'b' as NodeId, kind: 'mark', layer: 'default', pose: box(200, 500), data: {} },
      {
        id: 'edge' as NodeId, kind: 'mark', layer: 'default', pose: edgePose,
        data: {}, ...(parent ? { parent } : {}), dependsOn: ['a' as NodeId, 'b' as NodeId],
        derivePath: (_n: unknown, deps: readonly ({ pose: P } | undefined)[]) => {
          const [from, to] = [deps[0]?.pose, deps[1]?.pose];
          return from && to ? derive(from, to) : null;
        },
      },
    ] as never,
  });
  return scene as unknown as Scene<unknown, string, unknown>;
}

const plainScene = () =>
  createScene<unknown, string, P>({ systemLayers: [{ id: 'default' }] }) as unknown as Scene<unknown, string, unknown>;

const around = (x: number, y: number) => [
  { x, y }, { x: x + 10, y }, { x: x + 10, y: y + 10 }, { x, y: y + 10 },
];

describe('hitTestRect — a derived node', () => {
  it('marquee takes a derived node where its path is painted, not at its placeholder pose', () => {
    const scene = edgeScene();
    expect(hitTestRect(scene, { x: 95, y: 495, width: 10, height: 10 })).toContain('edge');
    expect(hitTestRect(scene, { x: -5, y: -5, width: 10, height: 10 })).not.toContain('edge');
  });

  it('lasso takes a derived node by its path too', () => {
    const scene = edgeScene();
    expect(hitTestLassoPolygon(scene, around(95, 495), 'intersect')).toContain('edge');
    expect(hitTestLassoPolygon(scene, around(-5, -5), 'intersect')).not.toContain('edge');
  });

  it('reads a non-polygon derived path as the node\'s outline, leaving the placeholder pose to the painter', () => {
    const scene = edgeScene((from, to) => ({ kind: 'rect', x: from.x, y: from.y, width: to.x - from.x, height: 20 }));
    expect(hitTestRect(scene, { x: 95, y: 495, width: 10, height: 10 })).toContain('edge');
    expect(hitTestRect(scene, { x: -5, y: -5, width: 10, height: 10 })).not.toContain('edge');
  });

  it('finds a derived path on the indexed walk after its pose frame turns it', () => {
    const scene = edgeScene(
      () => ({ kind: 'rect', x: 0, y: 0, width: 150, height: 10 }),
      undefined, { x: 0, y: 0, width: 0, height: 0, rotation: Math.PI / 2 },
    );
    scene.batch('Populate', () => {
      for (let i = 0; i < 600; i++) scene.add({ kind: 'mark', layer: 'default', pose: box(1000 + i, 1000), data: {} });
    });
    const area = { x: -12, y: 100, width: 5, height: 4 };
    expect(hitTestRect(scene, area)).toContain('edge');
    expect(hitTestRect(scene, area)).toContain('edge');
  });

  it('admits a flat lasso where it crosses an open outline within the clip', () => {
    const scene = edgeScene(undefined, 'box' as NodeId);
    const crossing = (x: number) => [{ x, y: 495 }, { x, y: 505 }];
    expect(hitTestLassoPolygon(scene, crossing(100), 'intersect')).toContain('edge');
    expect(hitTestLassoPolygon(scene, crossing(190), 'intersect')).not.toContain('edge');
  });

  it('gates a derived node by its container\'s clip at the path, not the placeholder', () => {
    const scene = edgeScene(undefined, 'box' as NodeId);
    expect(hitTestRect(scene, { x: 95, y: 495, width: 10, height: 10 })).toContain('edge');
    expect(hitTestRect(scene, { x: 195, y: 495, width: 10, height: 10 })).not.toContain('edge');
  });
});

it.each([false, true])('tests the painted contours of a mixed derived path (parts: %s)', (parts) => {
  const closed = pathFromD('M20 495 H40 V505 H20 Z M90 500 L120 500 L120 505');
  const fill = { paint: { color: '#026' } };
  const sceneWith = (openFill: 'none' | 'close') => {
    const path = { ...closed, openFill };
    const scene = edgeScene(() => parts ? pathFromParts([{ path, fill, stroke: INHERIT }])! : path, 'box' as NodeId);
    scene.update('edge' as NodeId, { data: { fill } });
    return scene;
  };
  const scene = sceneWith('none');
  const openRun = around(101, 495);
  const enclosure = [{ x: 18, y: 493 }, { x: 42, y: 493 }, { x: 42, y: 507 }, { x: 18, y: 507 }];
  expect(hitTestLassoPolygon(scene, openRun, 'intersect')).not.toContain('edge');
  expect(hitTestLassoPolygon(scene, enclosure, 'enclosed')).toContain('edge');

  scene.update('edge' as NodeId, { data: { fill, stroke: { paint: { color: '#026' }, width: 2 } } });
  expect(hitTestLassoPolygon(scene, openRun, 'intersect')).toContain('edge');
  expect(hitTestLassoPolygon(scene, enclosure, 'enclosed')).not.toContain('edge');
  expect(hitTestLassoPolygon(sceneWith('close'), openRun, 'intersect')).toContain('edge');
});

it.each([undefined, 'box' as NodeId])('picks the winning painter over multipart source ink (clip: %s)', (parent) => {
  const fill = { paint: { color: '#026' } };
  const derived = pathFromParts([
    { path: { kind: 'rect', x: 20, y: 495, width: 20, height: 10 }, fill },
    { path: { kind: 'rect', x: 100, y: 495, width: 20, height: 10 }, fill },
  ])!;
  const silhouette: Path = { kind: 'rect', x: 60, y: 495, width: 10, height: 10 };
  const scene = edgeScene(() => derived, parent);
  const registry = nodeShapesOf(scene);
  registry.register({
    id: 'test:custom-edge',
    matches: (node) => node.id === 'edge',
    paint: () => [{ kind: 'path', path: silhouette, fill }],
    silhouette: () => silhouette,
    ink: () => ({ filled: true, outset: 0, inset: 0 }),
  }, { priority: 'high' });
  const node = scene.get('edge' as NodeId)!;
  expect(shapeCoversPoint(node, node.pose, 65, 500, { derivedPath: derived, shapes: registry })).toBe(true);
  expect(shapeCoversPoint(node, node.pose, 30, 500, { derivedPath: derived, shapes: registry })).toBe(false);
  expect(hitTestRect(scene, { x: 64, y: 499, width: 2, height: 2 })).toContain('edge');
  expect(hitTestRect(scene, { x: 29, y: 499, width: 2, height: 2 })).not.toContain('edge');
  const enclosure = [{ x: 58, y: 492 }, { x: 72, y: 492 }, { x: 72, y: 508 }, { x: 58, y: 508 }];
  expect(hitTestLassoPolygon(scene, enclosure, 'enclosed')).toContain('edge');
});

it.each(['plain', 'parts'])('uses the view axes for pixel strokes in marquee and lasso (%s)', (kind) => {
  const path = { kind: 'rect' as const, x: 0, y: 0, width: 40, height: 20 };
  const stroke = { paint: { color: '#026' }, width: { px: 8 } };
  const scene = kind === 'parts'
    ? edgeScene(() => pathFromParts([{ path, stroke, fill: null }])!)
    : plainScene();
  const id = kind === 'parts' ? 'edge' : scene.add({ kind: 'mark', layer: 'default', pose: path, data: { stroke, fill: null } });
  const opts = { camera: { x: 0, y: 0, scale: { x: 4, y: 1 } } };
  expect(hitTestRect(scene, { x: 19, y: -3.5, width: 2, height: 0.5 }, opts)).toContain(id);
  expect(hitTestLassoPolygon(scene, [
    { x: 19, y: -3.5 }, { x: 21, y: -3.5 }, { x: 20, y: -3 },
  ], 'intersect', opts)).toContain(id);
});

it.each(['plain', 'marker', 'parts'])('tests pixel ink in a sheared copy (%s)', (kind) => {
  const scene = plainScene();
  const parent = scene.add({
    kind: 'group', layer: 'default', pose: box(0, 0), data: {},
    copiesFromPose: () => [[1, 0, 2, 1, 100, 0]],
  });
  const stroke = { paint: { color: '#026' }, width: { px: 8 } };
  const rect = { kind: 'rect' as const, x: 0, y: 0, width: 40, height: 20 };
  const path = linePath({ x: 0, y: 0 }, { x: 40, y: 0 });
  const marker = { key: 'test-area-arrow', drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: solid('#026') } };
  const dep = scene.add({ kind: 'mark', layer: 'default', pose: box(-100, -100), data: {} });
  const id = scene.add({
    kind: 'mark', layer: 'default', parent,
    pose: kind === 'marker' ? { ...rect, height: 0 } : rect,
    data: kind === 'marker' ? { path, fill: null, stroke: { ...stroke, paint: null, markerEnd: marker } }
      : { fill: null, stroke },
    ...(kind === 'parts' ? { dependsOn: [dep], derivePath: () => pathFromParts([{ path: rect, stroke, fill: null }]) } : {}),
  });
  const opts = { camera: { x: 0, y: 0, scale: { x: 4, y: 1 } } };
  const at = kind === 'marker' ? { x: 135, y: 7 } : { x: 113.5, y: -3.25 };
  const { x, y } = at;
  expect(hitTestRect(scene, { x: x - 0.1, y: y - 0.1, width: 0.2, height: 0.2 }, opts)).toContain(id);
  expect(hitTestLassoPolygon(scene, [
    { x: x - 0.1, y: y - 0.1 }, { x: x + 0.1, y: y - 0.1 }, { x, y: y + 0.1 },
  ], 'intersect', opts)).toContain(id);
});

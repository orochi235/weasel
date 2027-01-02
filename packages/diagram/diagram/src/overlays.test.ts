import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, RIGID_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DiagramSceneData } from './fromData';
import { worldRectOf } from './overlays';
import { linePath } from '@weasel-js/geom';

describe('worldRectOf', () => {
  it('places a container\'s member in the world, not in the container\'s frame', () => {
    const specs = diagramScene({
      nodes: [{ id: 'm', lines: ['m'], width: 60, height: 40, at: { x: 60, y: 140 }, pinned: true }],
      edges: [],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['m'], box: { x: 40, y: 100, width: 200, height: 100 }, pinned: true }],
    }, { layout: 'none' });
    const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    for (const spec of specs) scene.add(spec as never);
    expect(worldRectOf(scene, 'm')).toMatchObject({ x: 60, y: 140, width: 60, height: 40 });
  });

  it('places a scrolled container\'s member where the view shows it', () => {
    const specs = diagramScene({
      nodes: [{ id: 'm', lines: ['m'], width: 60, height: 40, at: { x: 60, y: 140 }, pinned: true }],
      edges: [],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['m'], box: { x: 40, y: 100, width: 200, height: 100 }, pinned: true }],
    }, { layout: 'none' });
    const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    for (const spec of specs) scene.add(spec as never);
    scene.scroll.set(asNodeId('k'), { x: 0, y: 30 });
    expect(worldRectOf(scene, 'm')).toMatchObject({ x: 60, y: 110, width: 60, height: 40 });
  });
});

it.each([
  [false, 0, Math.PI / 2, 40, 0],
  [true, 0, 0, 110, 200],
  [true, 0, Math.PI / 2, 140, 200],
  [true, Math.PI / 2, 0, 180, 210],
])('anchors a preview on its painted path (nested %s, parent turn %s, edge turn %s)', (nested, parentTurn, rotation, x, y) => {
  const scene = createScene<DiagramSceneData, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
  });
  const parent = nested ? scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 100, y: 200, width: 80, height: 80, rotation: parentTurn } }) : null;
  const edge = scene.add({
    id: asNodeId('edge'), kind: 'mark', layer: 'main', parent,
    pose: { x: 0, y: 0, width: 50, height: 30, rotation },
    data: { diagram: { from: {}, to: {} } },
  });
  scene.overrides.set(edge, { path: linePath({ x: 0, y: 0 }, { x: 20, y: 0 }) });
  const at = worldRectOf(scene, edge)!;
  expect(at.x).toBeCloseTo(x);
  expect(at.y).toBeCloseTo(y);
});

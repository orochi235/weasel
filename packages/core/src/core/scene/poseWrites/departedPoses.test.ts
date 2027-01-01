import { expect, it } from 'vitest';
import { AUTO_POSE_DESCRIPTOR } from '../../geometry/autoPoseDescriptor';
import type { LayoutStrategy } from '../../../layout/types';
import { IDENTITY_POSE_COMPOSITION } from '../posing/composePose';
import { departedPoses, previewLayoutEdit, type LayoutPreviewEdit } from './departedPoses';
import { createScene } from '../scene';
import { asNodeId, type RectPose } from '../types';

const box = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const base: LayoutStrategy<unknown> = {
  snap: { pickTarget: () => null }, getDropTargets: () => [], commitDrop: () => [],
  reflowPoses: () => new Map(), childPoses: () => new Map(),
};

it('shares the staged child list between the container node and its departure strategy', () => {
  const layout: LayoutStrategy<unknown> = {
    ...base,
    depart: (container, staying) => {
      expect(container.node?.children).toEqual(staying.map((child) => child.id));
      return { poses: new Map(staying.map(({ id }) => [id, box(25)])) };
    },
  };
  const scene = createScene<null, 'main', unknown>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION });
  const group = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout });
  const child = { kind: 'mark' as const, layer: 'main' as const, pose: box(0), data: null, parent: group };
  const gone = scene.add(child);
  const stays = scene.add(child);
  const preview = departedPoses(scene, new Map([[group, [gone]]]), scene.layoutOf, () => AUTO_POSE_DESCRIPTOR);
  scene.remove(gone);
  expect(preview.poses.get(stays)).toEqual(scene.get(stays)?.pose);
});

it('measures swapped children using the strategy of their staged parent', () => {
  const sceneMeasured = new Set<unknown>();
  const descriptorMeasured = new Set<unknown>();
  const scene = createScene<null, 'main', unknown>({
    systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION,
    layoutFrame: { bounds: (pose) => { sceneMeasured.add(pose); return pose as RectPose; } },
  });
  const own: LayoutStrategy<unknown> = {
    ...base,
    depart: (_container, staying) => ({ poses: new Map(staying.map(({ id, pose }) => [id, { ...pose as RectPose, width: 30 }])) }),
  };
  const caller = { ...own };
  const a = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout: own });
  const b = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout: own });
  const child = { kind: 'mark' as const, layer: 'main' as const, data: null };
  const u = scene.add({ ...child, pose: box(111), parent: a });
  const v = scene.add({ ...child, pose: box(222), parent: b });
  const descriptor = {
    ...AUTO_POSE_DESCRIPTOR,
    getBounds: (pose: unknown) => { descriptorMeasured.add(pose); return { ...pose as RectPose, width: 20 }; },
  };
  sceneMeasured.clear();
  departedPoses(scene, new Map([[a, [u]], [b, [v]]]), (id) => id === b ? caller : scene.layoutOf(id), () => descriptor, {
    parents: new Map([[u, b], [v, a]]),
  });
  expect(descriptorMeasured.has(scene.get(u)?.pose)).toBe(true);
  expect(descriptorMeasured.has(scene.get(v)?.pose)).toBe(false);
  expect(sceneMeasured.has(scene.get(v)?.pose)).toBe(true);
});

it('skips a declared layout when the scene frame cannot measure its container', () => {
  const layout: LayoutStrategy<unknown> = {
    ...base,
    depart: (_container, staying) => ({ poses: new Map(staying.map(({ id }) => [id, box(25)])) }),
  };
  const scene = createScene<null, 'main', unknown>({
    systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION,
    layoutFrame: { bounds: (pose) => (pose as RectPose).x === 0 ? null : pose as RectPose },
  });
  const group = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout });
  const child = { kind: 'mark' as const, layer: 'main' as const, pose: box(10), data: null, parent: group };
  const gone = scene.add(child);
  scene.add(child);
  const preview = departedPoses(scene, new Map([[group, [gone]]]), scene.layoutOf, () => AUTO_POSE_DESCRIPTOR);
  expect(preview).toEqual({ poses: new Map(), arranged: [] });
});

it.each(['negative index', 'reorder', 'return to source', 'insert then remove'] as const)(
  'matches the live layout for %s', (edit) => {
    let refuseArrivals = false;
    const layout: LayoutStrategy<unknown> = {
      ...base,
      arrive: () => refuseArrivals ? null : undefined,
      childPoses: (_container, children) => new Map(children.map(({ id }, index) => [id, box(index * 10)])),
    };
    const scene = createScene<null, 'main', unknown>({ systemLayers: [{ id: 'main' }], composition: IDENTITY_POSE_COMPOSITION });
    const a = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout });
    const b = scene.add({ kind: 'group', layer: 'main', pose: box(0), data: null, layout });
    const mark = { kind: 'mark' as const, layer: 'main' as const, data: null, pose: box(0) };
    const children = [scene.add({ ...mark, parent: a }), scene.add({ ...mark, parent: a }), scene.add({ ...mark, parent: a })];
    const newId = asNodeId('new');
    const newChild = { ...mark, parent: a, id: newId };
    const moves = edit === 'reorder' ? [{ id: children[1]!, parent: a, index: 0 }]
      : edit === 'return to source' ? [{ id: children[0]!, parent: b }, { id: children[0]!, parent: a }] : [];
    const inserts = edit === 'negative index' ? [{ ...newChild, index: -1 }] : edit === 'insert then remove' ? [newChild] : [];
    const removes = edit === 'insert then remove' ? [newId] : [];
    const staged: LayoutPreviewEdit = { moves, inserts, removes };
    refuseArrivals = edit === 'return to source' || edit === 'insert then remove';
    const before = new Map(children.map((id) => [id, scene.get(id)?.pose]));
    const predicted = previewLayoutEdit(scene, staged);
    scene.batch('Edit', () => {
      for (const child of inserts) scene.add(child);
      for (const { id, parent, ...slot } of moves) scene.move(id, parent, 'index' in slot ? slot.index : undefined);
      for (const id of removes) scene.remove(id);
    });
    const actual = new Map(children.flatMap((id) => {
      const pose = scene.get(id)?.pose;
      return pose === before.get(id) ? [] : [[id, pose] as const];
    }));
    expect(predicted).toEqual(actual);
  },
);

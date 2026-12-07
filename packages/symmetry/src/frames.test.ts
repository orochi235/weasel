import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, RECT_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { createSymmetry } from './controller';
import { reachFrom, restorer } from './frames';
import { symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';

function composedWithLockedLeaf() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RECT_POSE_COMPOSITION,
  });
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 100, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
  const leaf = scene.add({
    kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
    pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  scene.setLocked(leaf, true);
  return { scene, sym, group, leaf };
}

describe('moving the center of a group holding a locked shape', () => {
  it('keeps the locked shape where it drew through a preview, a cancel and an update', () => {
    const { scene, sym, group, leaf } = composedWithLockedLeaf();
    const restore = restorer(scene as never, group);
    sym.preview(group, { center: { x: 130, y: 0 } });
    restore.wrote({ center: { x: 130, y: 0 } });
    expect(scene.get(leaf)!.pose).toMatchObject({ x: -10, y: 10 });
    restore.restore();
    expect(scene.get(leaf)!.pose).toMatchObject({ x: 20, y: 10 });
    sym.update(group, { center: { x: 150, y: 0 } });
    expect(scene.get(leaf)!.pose).toMatchObject({ x: -30, y: 10 });
    expect(scene.get(leaf)!.locked).toBe(true);
  });
});

describe('reachFrom', () => {
  it('leaves out a hidden shape, which draws nothing', () => {
    const { scene, group } = composedWithLockedLeaf();
    const near = reachFrom(scene as never, group, { x: 100, y: 0 });
    const far = scene.add({
      kind: 'mark', layer: 'main', parent: group, pose: { x: 2000, y: 0, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    scene.setHidden(far, true);
    expect(reachFrom(scene as never, group, { x: 100, y: 0 })).toBe(near);
  });

  it('measures a turned shape by its own corners, not those of an upright box around it', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const group = createSymmetry(scene as never).create({ center: { x: 0, y: 0 } });
    scene.add({
      kind: 'mark', layer: 'main', parent: group,
      pose: { x: 0, y: 99, width: 200, height: 2, rotation: -Math.PI / 4 } as RectPose, data: { path: rectPath(0, 0, 200, 2) },
    });
    expect(reachFrom(scene as never, group, { x: 0, y: 0 })).toBeCloseTo(Math.hypot(100 + 101 / Math.SQRT2, 100 - 99 / Math.SQRT2), 6);
  });
});


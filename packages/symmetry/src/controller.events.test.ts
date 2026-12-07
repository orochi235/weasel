import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, RECT_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { createSymmetry } from './controller';
import { symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';

function inFrame() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: symmetryRegistry, composition: RECT_POSE_COMPOSITION,
  });
  const sym = createSymmetry(scene as never);
  const frame = scene.add({ kind: 'group', layer: 'main', id: asNodeId('frame'), pose: { x: 0, y: 0, width: 400, height: 400 }, data: {} });
  const group = sym.create({ center: { x: 100, y: 50 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS }, parent: frame });
  scene.add({
    kind: 'mark', layer: 'main', parent: group, pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, sym, frame, group };
}

describe('SymmetryController.subscribe', () => {
  it('hears a scroll of the active group\'s container, which moves the center it reads', () => {
    const { scene, sym, frame, group } = inFrame();
    const before = sym.read(group)!.center;
    let heard = 0;
    const off = sym.subscribe(() => heard++);
    scene.scroll.set(frame, { x: 0, y: 30 });
    expect(sym.read(group)!.center).not.toEqual(before);
    expect(heard).toBe(1);
    off();
    scene.scroll.set(frame, null);
    expect(heard).toBe(1);
  });
});

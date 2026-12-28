import { createScene, RIGID_POSE_COMPOSITION, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { createSymmetry } from './controller';

function setup() {
  const scene = createScene<unknown, 'base' | 'upper', RectPose>({
    systemLayers: [{ id: 'base' }, { id: 'upper' }], composition: RIGID_POSE_COMPOSITION,
  });
  return { scene, sym: createSymmetry(scene as never) };
}

it('preserves the size of the box when moving the center', () => {
  const { scene, sym } = setup();
  const id = sym.create({ center: { x: 0, y: 0 } });
  scene.setPose(id, { x: 10, y: 20, width: 100, height: 80 });
  sym.update(id, { center: { x: 80, y: 90 } });
  expect(scene.get(id)?.pose).toMatchObject({ x: 30, y: 50, width: 100, height: 80 });
});

it('applies a spec edit while refusing a center move that would displace originals', () => {
  const { scene, sym } = setup();
  const id = sym.create({ center: { x: 0, y: 0 } });
  const pose: RectPose = { x: 0, y: 0, width: 0, height: 0, transform: [0, 0, 0, 1] };
  scene.add({ kind: 'mark', parent: id, layer: 'base', pose, data: {} });
  scene.setPose(id, pose);
  sym.update(id, { center: { x: 100, y: 0 }, spec: { angle: 1 } });
  expect(scene.get(id)?.pose).toEqual(pose);
  expect(sym.read(id)?.spec.angle).toBe(1);
});

it('defaults a nested symmetry group to the parent layer', () => {
  const { scene, sym } = setup();
  const parent = sym.create({ center: { x: 0, y: 0 }, layer: 'upper' });
  const child = sym.create({ center: { x: 0, y: 0 }, parent });
  expect(scene.get(child)?.layer).toBe('upper');
});

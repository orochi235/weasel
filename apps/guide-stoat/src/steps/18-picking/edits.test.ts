import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import type { BoxData, StoatData } from './drawBox';
import { canRecolor, recolor } from './edits';
import type { StoatLayer } from './Stoat';

const pose = { x: 0, y: 0, width: 10, height: 10 };
const box = (color: string): BoxData => ({ role: 'box', fill: { paint: { color } }, stroke: { paint: { color: '#000' }, width: 1 } });
const [ALONE, GROUP, MEMBER] = ['alone', 'group', 'member'].map(asNodeId);

function sceneOf() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({ id: ALONE, kind: 'mark', layer: 'boxes', pose, data: box('#111') });
  scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose, data: { role: 'group' } });
  scene.add({ id: MEMBER, parent: GROUP, kind: 'mark', layer: 'boxes', pose, data: box('#222') });
  return scene;
}
const fills = (scene: ReturnType<typeof sceneOf>) => [ALONE, MEMBER].map((id) => (scene.get(id)!.data as BoxData).fill.paint);

it.each<[string, (scene: ReturnType<typeof sceneOf>) => void]>([
  ['itself', (scene) => scene.setLocked(ALONE, true)],
  ['by its group', (scene) => scene.setLocked(GROUP, true)],
  ['by its layer', (scene) => scene.setLayerLocked('boxes', true)],
])('refuses to recolor while a box is locked %s', (_how, lock) => {
  const scene = sceneOf();
  expect(canRecolor(scene)).toBe(true);
  lock(scene);
  expect(canRecolor(scene)).toBe('A box is locked');
  recolor(scene);
  expect(fills(scene)).toEqual([{ color: '#111' }, { color: '#222' }]);
});

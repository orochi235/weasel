import { expect, it } from 'vitest';
import { addPage, createScene, nextPageId, pageRunOf, pagesOf } from '@weasel-js/core';
import { canAddPage } from './canAddPage';
import { ID, PAGE_SIZE, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;
const add = (scene: StoatScene) => addPage(scene, { id: nextPageId(pagesOf(scene)?.pages ?? []), ...PAGE_SIZE });

it('refuses Add page while the page run is locked, where the scene would throw', () => {
  const scene = sceneOf();
  expect(canAddPage(scene)).toBe(true);
  scene.setLocked(pageRunOf(scene)!, true);
  expect(canAddPage(scene)).toBe('The pages are locked');
  expect(() => add(scene)).toThrow();
});

it.each<[string, (scene: StoatScene) => void]>([
  ['a locked page', (scene) => scene.setLocked(ID.page1, true)],
  ['the boxes layer locked', (scene) => scene.setLayerLocked('boxes', true)],
])('adds a page with %s, which leaves the run free', (_, lock) => {
  const scene = sceneOf();
  lock(scene);
  expect(canAddPage(scene)).toBe(true);
  add(scene);
  expect(pagesOf(scene)?.pages).toHaveLength(3);
});

import { expect, it } from 'vitest';
import { addPage, createScene, nextPageId, pageRunOf, pagesOf } from '@weasel-js/core';
import { canAddPage } from './canAddPage';
import { ID, PAGE_SIZE, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;
const add = (scene: StoatScene) => addPage(scene, { id: nextPageId(pagesOf(scene)?.pages ?? []), ...PAGE_SIZE });

it.each<[string, (scene: StoatScene) => void]>([
  ['the page run', (scene) => scene.setLocked(pageRunOf(scene)!, true)],
  ['the boxes layer', (scene) => scene.setLayerLocked('boxes', true)],
])('refuses Add page while %s is locked, where the scene would throw', (_, lock) => {
  const scene = sceneOf();
  expect(canAddPage(scene)).toBe(true);
  lock(scene);
  expect(canAddPage(scene)).toBe('The pages are locked');
  expect(() => add(scene)).toThrow();
});

it('adds a page beside a locked one', () => {
  const scene = sceneOf();
  scene.setLocked(ID.page1, true);
  expect(canAddPage(scene)).toBe(true);
  add(scene);
  expect(pagesOf(scene)?.pages).toHaveLength(3);
});

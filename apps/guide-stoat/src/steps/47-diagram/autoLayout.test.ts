import { expect, it } from 'vitest';
import { placedPagesOf, worldPoseOf, type NodeId, type RectPose } from '@weasel-js/core';
import { autoLayout } from './autoLayout';
import { ID, createFirstScene } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;

/** The opening document, with each box `moves` names shifted by that much in its parent's frame. */
function opening(moves: [NodeId, Partial<RectPose>][] = []) {
  const scene = createFirstScene();
  scene.batch('Move', () => {
    for (const [id, by] of moves) {
      const pose = scene.get(id)!.pose;
      scene.setPose(id, { ...pose, x: pose.x + (by.x ?? 0), y: pose.y + (by.y ?? 0) });
    }
  });
  return scene;
}
const firstPage = (scene: StoatScene) => placedPagesOf(scene)[0]!;
const worldOf = (scene: StoatScene, id: NodeId) => worldPoseOf(scene, id);
const OPENING = createFirstScene();

it('says an arranged page is laid out when a box on it is locked', () => {
  const scene = opening();
  scene.setLocked(ID.start, true);
  expect(autoLayout(scene, firstPage(scene))).toEqual({ moved: 0 });
});

it('reports the locks, and writes nothing, when only locked boxes are out of line', () => {
  const scene = opening([[ID.work, { y: 20 }]]);
  scene.setLayerLocked('boxes', true);
  const before = scene.getVersion();
  expect(autoLayout(scene, firstPage(scene))).toEqual({ refused: 'Auto layout would move locked boxes' });
  expect(scene.getVersion()).toBe(before);
});

it('lines an unlocked box up around the locked ones', () => {
  const scene = opening([[ID.work, { y: 20 }]]);
  scene.setLocked(ID.start, true);
  scene.setLocked(ID.done, true);
  expect(autoLayout(scene, firstPage(scene))).toEqual({ moved: 1 });
  expect(worldOf(scene, ID.work)).toEqual(worldOf(OPENING, ID.work));
  expect(worldOf(scene, ID.start)).toEqual(worldOf(OPENING, ID.start));
  expect(worldOf(scene, ID.done)).toEqual(worldOf(OPENING, ID.done));
});

it('plans around a locked box whose own move would leave the page, and moves the others', () => {
  // Start moved right: laid out from there, unlocked, the row runs Done off the page's right edge.
  const unlocked = opening([[ID.start, { x: 160 }]]);
  expect(autoLayout(unlocked, firstPage(unlocked))).toEqual({ refused: 'Auto layout would not fit on the page' });
  // With Done locked where it stands, the row is laid out around it, and Start goes back in line.
  const scene = opening([[ID.start, { x: 160 }]]);
  scene.setLocked(ID.done, true);
  expect(autoLayout(scene, firstPage(scene))).toEqual({ moved: 1 });
  expect(worldOf(scene, ID.start)).toEqual(worldOf(OPENING, ID.start));
  expect(worldOf(scene, ID.done)).toEqual(worldOf(OPENING, ID.done));
});

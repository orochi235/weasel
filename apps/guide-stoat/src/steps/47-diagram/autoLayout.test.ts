import { expect, it } from 'vitest';
import { placedPagesOf, worldPoseOf, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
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
  expect(autoLayout(scene, firstPage(scene))).toEqual({ moved: 0, wrote: false });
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
  expect(autoLayout(scene, firstPage(scene))).toMatchObject({ moved: 1, wrote: true });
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
  expect(autoLayout(scene, firstPage(scene))).toMatchObject({ moved: 1, wrote: true });
  expect(worldOf(scene, ID.start)).toEqual(worldOf(OPENING, ID.start));
  expect(worldOf(scene, ID.done)).toEqual(worldOf(OPENING, ID.done));
});

it.each([
  ['refuses a move onto a lane turned across the row', Math.PI / 2, { refused: 'Auto layout would cover a lane' }],
  ['moves a box past a lane that lies clear of the row', 0, { moved: 1, wrote: true }],
])('%s', (_, rotation, outcome) => {
  // Work out of line, so the layout moves it back to x 220 to 340 on the page. Turned a quarter about its center, the
  // lane runs down the page from x 240 to 360, across that spot; unturned, it lies under the row.
  const scene = opening([[ID.work, { y: 20 }]]);
  scene.batch('Turn', () => scene.setPose(ID.lane, { ...scene.get(ID.lane)!.pose, rotation }));
  scene.setLocked(ID.start, true);
  scene.setLocked(ID.done, true);
  expect(autoLayout(scene, firstPage(scene))).toMatchObject(outcome);
});

it('says it wrote something when it only set the connectors\' ports', () => {
  const scene = opening();
  // The connector from Start to Work joined at their bodies, with no port named, as a body drop leaves it.
  scene.batch('Unport', () => {
    const node = scene.get(ID.startToWork)!;
    const data = node.data as { diagram: { from: object; to: object } };
    scene.update(ID.startToWork, { data: { ...data, diagram: { ...data.diagram, from: {}, to: {} } } as never });
  });
  const before = scene.getVersion();
  expect(autoLayout(scene, firstPage(scene))).toEqual({ moved: 0, wrote: true });
  expect(scene.getVersion()).not.toBe(before);
});

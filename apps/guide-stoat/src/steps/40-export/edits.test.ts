import { expect, it } from 'vitest';
import { ID, createFirstScene } from './document';
import { addBox, canAddBox } from '../36-large/edits';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Each box in the lane, by its label's text and its fill. */
const inLane = (scene: StoatScene) => scene.childrenOf(ID.lane).map((id) => {
  const data = scene.get(id)?.data;
  const label = scene.get(scene.childrenOf(id)[0]!)?.data;
  return [
    label?.role === 'label' ? label.text : undefined,
    data?.role === 'box' ? (data.fill.paint as { color?: string }).color : undefined,
  ];
});

it('gives a new box the number of a deleted one, never one still in the document, and undo and redo keep it', () => {
  const scene = createFirstScene();
  addBox(scene);
  addBox(scene);
  scene.remove(scene.childrenOf(ID.lane)[0]!);
  addBox(scene);
  const both = [['Box 2', '#fdd0a2'], ['Box 1', '#dadaeb']];
  expect(inLane(scene)).toEqual(both);
  const ids = scene.childrenOf(ID.lane);
  scene.undo();
  expect(inLane(scene)).toEqual([['Box 2', '#fdd0a2']]);
  scene.redo();
  expect(inLane(scene)).toEqual(both);
  expect(scene.childrenOf(ID.lane)).toEqual(ids);
});

it('numbers added boxes from 1 whatever was drawn, and keeps the number of one moved out of the lane', () => {
  const scene = createFirstScene();
  scene.add({
    kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#000000' } }, stroke: { paint: { color: '#000000' }, width: 2 } },
  });
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 1', '#dadaeb']]);
  scene.move(scene.childrenOf(ID.lane)[0]!, ID.page2);
  addBox(scene);
  expect(inLane(scene)).toEqual([['Box 2', '#fdd0a2']]);
});

it.each<[string, (scene: StoatScene, hidden: boolean) => void]>([
  ['hidden', (scene, hidden) => scene.setHidden(ID.lane, hidden)],
  ['on a hidden page', (scene, hidden) => scene.setHidden(ID.page1, hidden)],
  ['on a hidden layer', (scene, hidden) => scene.setLayerVisible('boxes', !hidden)],
])('adds no box to a lane %s, says why, and adds one once it is shown', (_name, hide) => {
  const scene = createFirstScene();
  hide(scene, true);
  expect(canAddBox(scene)).toBe('The lane is hidden');
  addBox(scene);
  expect(inLane(scene)).toEqual([]);
  hide(scene, false);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(inLane(scene)).toHaveLength(1);
});

it('adds to the first lane that is shown', () => {
  const scene = createFirstScene();
  const { id: _id, parent: _parent, ...lane } = scene.get(ID.lane)!;
  const second = scene.add({ ...lane, kind: 'mark', parent: ID.page2 });
  scene.setHidden(ID.lane, true);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(inLane(scene)).toEqual([]);
  expect(scene.childrenOf(second)).toHaveLength(1);
});

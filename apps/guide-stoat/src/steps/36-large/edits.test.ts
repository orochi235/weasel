import { expect, it } from 'vitest';
import { ID, createFirstScene } from './document';
import { LANE_LAYOUT } from '../25-followers/lane';
import { addBox, canAddBox } from './edits';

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
  ['the lane', (scene, hidden) => scene.setHidden(ID.lane, hidden)],
  ["the lane's page", (scene, hidden) => scene.setHidden(ID.page1, hidden)],
  ["the lane's layer", (scene, hidden) => scene.setLayerVisible('boxes', !hidden)],
])('adds nothing while %s is hidden, and adds again once it is shown', (_what, hide) => {
  const scene = createFirstScene();
  hide(scene, true);
  const before = scene.historyEntries().length;
  expect(canAddBox(scene)).toBe('The lane is hidden');
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(before);
  hide(scene, false);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(scene.childrenOf(ID.lane)).toHaveLength(1);
});

it('adds to the next lane in view when the first is hidden', () => {
  const scene = createFirstScene();
  const second = scene.add({
    parent: ID.page2, kind: 'mark', layer: 'boxes', pose: { x: 20, y: 170, width: 560, height: 120 },
    layout: LANE_LAYOUT, data: scene.get(ID.lane)!.data,
  });
  scene.setHidden(ID.lane, true);
  expect(canAddBox(scene)).toBe(true);
  addBox(scene);
  expect(scene.childrenOf(second)).toHaveLength(1);
  expect(scene.childrenOf(ID.lane)).toEqual([]);
});

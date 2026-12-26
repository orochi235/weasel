import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createScene, encodeSceneDocument, type RectPose } from '@weasel-js/core';
import { STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { addBox } from './edits';
import { openFromFile } from './file';
import { labelData } from './label';
import { STOAT_SCENE as EARLIER_SCENE } from '../25-followers/document';
import type { StoatData as EarlierData, StoatLayer as EarlierLayer } from '../25-followers/model';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', () => ({ pickFile: () => Promise.resolve(disk.picks.shift() ?? null), downloadBlob: () => {} }));

afterEach(() => {
  disk.picks = [];
});

const sceneOf = (boxes = 0) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  for (let i = 0; i < boxes; i++) addBox(scene);
  return scene;
};
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
/** How many boxes "Add box" made: the ones the lane holds. */
const boxCount = (scene: ReturnType<typeof sceneOf>) => scene.childrenOf(asNodeId('lane')).length;

/** Queues a file for the next Open, whose text arrives when `read` or `fail` is called. */
function queueFile(name: string, boxes: number) {
  let read = () => {};
  let fail = () => {};
  const text = new Promise<string>((resolve, reject) => {
    read = () => resolve(JSON.stringify(encodeSceneDocument(sceneOf(boxes))));
    fail = () => reject(new Error('unreadable'));
  });
  disk.picks.push({ name, text: () => text });
  return { read, fail };
}

it('reports a document that loaded with a history it could not restore as opened', async () => {
  const saved = sceneOf();
  const id = saved.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  saved.remove(id);
  const doc = JSON.parse(JSON.stringify(encodeSceneDocument(saved))) as {
    history: { history: { undoStack: { baseOps: { args?: unknown }[] }[] } };
  };
  delete doc.history.history.undoStack[0].baseOps[0].args;
  disk.picks.push(new File([JSON.stringify(doc)], 'broken-history.json'));
  const scene = sceneOf();
  scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  const status = await openFromFile(scene);
  expect(scene.renderOrderNodes()).toHaveLength(sceneOf().renderOrderNodes().length);
  expect(status).toMatch(/^Opened broken-history\.json, without its history: /);
});

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const scene = sceneOf();
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene);
  const second = openFromFile(scene);
  quick.read();
  expect(await second).toBe('Opened quick.json, history restored');
  slow[late]();
  expect(await first).toBeNull();
  expect(boxCount(scene)).toBe(1);
  expect(scene.canUndo()).toBe(true);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = sceneOf();
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene);
  expect(await openFromFile(scene)).toBe('Nothing opened');
  only.read();
  expect(await first).toBe('Opened only.json, history restored');
  expect(boxCount(scene)).toBe(2);
});

it("opens a Chapter 25 save with its labels as this chapter's text, and says its history no longer matches", async () => {
  const earlier = createScene<EarlierData, EarlierLayer, RectPose>(EARLIER_SCENE);
  earlier.batch('Move', () => earlier.setPose(asNodeId('start'), { ...earlier.get(asNodeId('start'))!.pose, x: 60 }));
  disk.picks.push(new File([JSON.stringify(encodeSceneDocument(earlier))], 'chapter-25.json'));
  const scene = sceneOf();
  expect(await openFromFile(scene)).toBe('Opened chapter-25.json, history mismatched');
  expect(scene.get(asNodeId('start-label'))?.data).toEqual(labelData('Start'));
});

it('opens a save of its own as it was, history and all', async () => {
  const saved = sceneOf(1);
  disk.picks.push(new File([JSON.stringify(encodeSceneDocument(saved))], 'chapter-26.json'));
  const scene = sceneOf();
  expect(await openFromFile(scene)).toBe('Opened chapter-26.json, history restored');
  expect(scene.get(asNodeId('start-label'))?.data).toEqual(saved.get(asNodeId('start-label'))?.data);
});

it('opens a Chapter 25 save whose labeled boxes were all deleted, and keeps no history that would undo one back', async () => {
  const earlier = createScene<EarlierData, EarlierLayer, RectPose>(EARLIER_SCENE);
  const labeled = [...earlier.nodes.values()].filter((node) => node.data?.role === 'label').map((node) => node.parent!);
  earlier.batch('Delete', () => { for (const id of labeled) earlier.remove(id); });
  expect([...earlier.nodes.values()].some((node) => node.data?.role === 'label')).toBe(false);
  disk.picks.push(new File([JSON.stringify(encodeSceneDocument(earlier))], 'chapter-25-unlabeled.json'));
  const scene = sceneOf();
  expect(await openFromFile(scene)).toBe('Opened chapter-25-unlabeled.json, history mismatched');
  expect(scene.canUndo()).toBe(false);
});

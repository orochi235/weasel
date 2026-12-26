import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createScene, encodeSceneDocument, type RectPose } from '@weasel-js/core';
import { STOAT_SCENE } from './document';
import { addBox } from './edits';
import type { StoatData, StoatLayer } from './model';
import { openFromFile } from './file';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', () => ({ pickFile: () => Promise.resolve(disk.picks.shift() ?? null), downloadBlob: () => {} }));

/** What Open calls once it has replaced the document. */
const didLoad = vi.fn();

afterEach(() => {
  didLoad.mockClear();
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
  const status = await openFromFile(scene, didLoad);
  expect(scene.renderOrderNodes()).toHaveLength(sceneOf().renderOrderNodes().length);
  expect(status).toMatch(/^Opened broken-history\.json, without its history: /);
  expect(didLoad).toHaveBeenCalledTimes(1);
});

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const scene = sceneOf();
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene, didLoad);
  const second = openFromFile(scene, didLoad);
  quick.read();
  expect(await second).toBe('Opened quick.json, history restored');
  slow[late]();
  expect(await first).toBeNull();
  expect(didLoad).toHaveBeenCalledTimes(1);
  expect(boxCount(scene)).toBe(1);
  expect(scene.canUndo()).toBe(true);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = sceneOf();
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene, didLoad);
  expect(await openFromFile(scene, didLoad)).toBe('Nothing opened');
  expect(didLoad).not.toHaveBeenCalled();
  only.read();
  expect(await first).toBe('Opened only.json, history restored');
  expect(boxCount(scene)).toBe(2);
});

it('tells the app a document loaded, so it can drop what it keeps beside one, and not for one that did not', async () => {
  const loaded = vi.fn();
  const good = queueFile('good.json', 1);
  const opening = openFromFile(sceneOf(), loaded);
  good.read();
  await opening;
  expect(loaded).toHaveBeenCalledTimes(1);
  const bad = queueFile('bad.json', 1);
  const failing = openFromFile(sceneOf(), loaded);
  bad.fail();
  await failing;
  expect(await openFromFile(sceneOf(), loaded)).toBe('Nothing opened');
  expect(loaded).toHaveBeenCalledTimes(1);
});

it('says a document loaded only once it is in the scene, even when its history then fails', async () => {
  const scene = sceneOf();
  const loaded = vi.fn();
  expect(await openFromFile(scene, loaded)).toBe('Nothing opened');
  disk.picks.push(new File(['not json'], 'bad.json'));
  expect(await openFromFile(scene, loaded)).toMatch(/^Could not open bad\.json/);
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene, loaded);
  const second = openFromFile(scene, loaded);
  quick.read();
  await second;
  slow.read();
  await first;
  expect(loaded).toHaveBeenCalledTimes(1);
  const saved = sceneOf();
  const id = saved.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  saved.remove(id);
  const doc = JSON.parse(JSON.stringify(encodeSceneDocument(saved))) as {
    history: { history: { undoStack: { baseOps: { args?: unknown }[] }[] } };
  };
  delete doc.history.history.undoStack[0].baseOps[0].args;
  disk.picks.push(new File([JSON.stringify(doc)], 'broken-history.json'));
  expect(await openFromFile(scene, loaded)).toMatch(/without its history/);
  expect(loaded).toHaveBeenCalledTimes(2);
});

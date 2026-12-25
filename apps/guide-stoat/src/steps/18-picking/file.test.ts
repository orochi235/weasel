import { afterEach, expect, it, vi } from 'vitest';
import { createScene, encodeSceneDocument, type RectPose } from '@weasel-js/core';
import type { StoatData } from './drawBox';
import { addBox } from './edits';
import { openFromFile } from './file';
import type { StoatLayer } from './Stoat';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', () => ({ pickFile: () => Promise.resolve(disk.picks.shift() ?? null), downloadBlob: () => {} }));

afterEach(() => {
  disk.picks = [];
});

const sceneOf = (boxes = 0) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  for (let i = 0; i < boxes; i++) addBox(scene);
  return scene;
};
const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;
const boxCount = (scene: ReturnType<typeof sceneOf>) => scene.renderOrderNodes().filter((n) => n.data.role === 'box').length;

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
  const loaded = vi.fn();
  scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box });
  const status = await openFromFile(scene, loaded);
  expect(scene.renderOrderNodes()).toHaveLength(0);
  expect(loaded).toHaveBeenCalledTimes(1);
  expect(status).toMatch(/^Opened broken-history\.json, without its history: /);
});

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const scene = sceneOf();
  const loaded = vi.fn();
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene, loaded);
  const second = openFromFile(scene, loaded);
  quick.read();
  expect(await second).toBe('Opened quick.json, history restored');
  slow[late]();
  expect(await first).toBeNull();
  expect(boxCount(scene)).toBe(1);
  expect(scene.canUndo()).toBe(true);
  expect(loaded).toHaveBeenCalledTimes(1);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = sceneOf();
  const loaded = vi.fn();
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene, loaded);
  expect(await openFromFile(scene, loaded)).toBe('Nothing opened');
  expect(loaded).not.toHaveBeenCalled();
  only.read();
  expect(await first).toBe('Opened only.json, history restored');
  expect(boxCount(scene)).toBe(2);
});

import { createScene, encodeSceneDocument, type RectPose } from '@weasel-js/core';
import { afterEach, expect, it, vi } from 'vitest';
import type { StoatData } from './drawBox';
import { addBox } from './edits';
import { openFromFile } from './file';
import type { StoatLayer } from './Stoat';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', () => ({
  pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));

afterEach(() => {
  disk.picks = [];
});

const sceneOf = (boxes = 0) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  for (let i = 0; i < boxes; i++) addBox(scene);
  return scene;
};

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

const boxCount = (scene: ReturnType<typeof sceneOf>) => scene.renderOrderNodes().filter((n) => n.data.role === 'box').length;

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
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene, () => {});
  expect(await openFromFile(scene, () => {})).toBe('Nothing opened');
  only.read();
  expect(await first).toBe('Opened only.json, history restored');
  expect(boxCount(scene)).toBe(2);
});

it('tells of a load once its history has settled, and of nothing when the file is refused', async () => {
  const scene = sceneOf(1);
  scene.undo();
  const loaded = vi.fn(() => expect(scene.canUndo()).toBe(true));
  disk.picks.push({ name: 'broken.json', text: () => Promise.resolve('not a document') });
  expect(await openFromFile(scene, loaded)).toMatch(/^Could not open broken\.json/);
  expect(loaded).not.toHaveBeenCalled();
  queueFile('good.json', 1).read();
  expect(await openFromFile(scene, loaded)).toBe('Opened good.json, history restored');
  expect(loaded).toHaveBeenCalledTimes(1);
});

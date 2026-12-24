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

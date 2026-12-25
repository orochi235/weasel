import { createScene, encodeSceneDocument } from '@weasel-js/core';
import { afterEach, expect, it, vi } from 'vitest';
import { STOAT_SCENE } from './document';
import { openFromFile } from './file';
import type { StoatData, StoatLayer } from './model';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', () => ({
  pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
  downloadBlob: () => {},
}));

afterEach(() => {
  disk.picks = [];
});

const box = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } as const;

/** Stoat's document, with `extra` more boxes drawn on it, each its own undo entry. */
const sceneOf = (extra = 0) => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  for (let i = 0; i < extra; i++) {
    scene.batch('Draw', () => scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: box }));
  }
  return scene;
};

/** Queues a file for the next Open, whose text arrives when `read` or `fail` is called. */
function queueFile(name: string, extra: number) {
  let read = () => {};
  let fail = () => {};
  const text = new Promise<string>((resolve, reject) => {
    read = () => resolve(JSON.stringify(encodeSceneDocument(sceneOf(extra))));
    fail = () => reject(new Error('unreadable'));
  });
  disk.picks.push({ name, text: () => text });
  return { read, fail };
}

const boxCount = (scene: ReturnType<typeof sceneOf>) => scene.renderOrderNodes().filter((n) => n.data?.role === 'box').length;

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const scene = sceneOf();
  const base = boxCount(scene);
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene);
  const second = openFromFile(scene);
  quick.read();
  expect(await second).toBe('Opened quick.json, history restored');
  slow[late]();
  expect(await first).toBeNull();
  expect(boxCount(scene)).toBe(base + 1);
  expect(scene.canUndo()).toBe(true);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = sceneOf();
  const base = boxCount(scene);
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene);
  expect(await openFromFile(scene)).toBe('Nothing opened');
  only.read();
  expect(await first).toBe('Opened only.json, history restored');
  expect(boxCount(scene)).toBe(base + 2);
});

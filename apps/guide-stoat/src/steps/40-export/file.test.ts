import { afterEach, expect, it, vi } from 'vitest';
import { encodeSceneDocument } from '@weasel-js/core';
import { ID, createFirstScene } from './document';
import { addBox } from '../36-large/edits';
import { openFromFile } from '../36-large/file';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(), pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));

afterEach(() => {
  disk.picks = [];
});

/** Queues a file of a document with `boxes` added, whose text arrives when `read` or `fail` is called. */
function queueFile(name: string, boxes: number) {
  let read = () => {};
  let fail = () => {};
  const text = new Promise<string>((resolve, reject) => {
    const saved = createFirstScene();
    for (let i = 0; i < boxes; i++) addBox(saved);
    read = () => resolve(JSON.stringify(encodeSceneDocument(saved)));
    fail = () => reject(new Error('unreadable'));
  });
  disk.picks.push({ name, text: () => text });
  return { read, fail };
}

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const scene = createFirstScene();
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  const first = openFromFile(scene);
  const second = openFromFile(scene);
  quick.read();
  expect(await second).toEqual({ loaded: true, status: 'Opened quick.json, history restored' });
  slow[late]();
  expect(await first).toBeNull();
  expect(scene.childrenOf(ID.lane)).toHaveLength(1);
  expect(scene.canUndo()).toBe(true);
});

it('still loads the first file when a second picker is canceled', async () => {
  const scene = createFirstScene();
  const only = queueFile('only.json', 2);
  const first = openFromFile(scene);
  expect(await openFromFile(scene)).toEqual({ loaded: false, status: 'Nothing opened' });
  only.read();
  expect((await first)?.loaded).toBe(true);
  expect(scene.childrenOf(ID.lane)).toHaveLength(2);
});

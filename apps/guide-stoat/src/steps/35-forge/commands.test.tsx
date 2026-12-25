import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  WeaselProvider, dynamicActionId, encodeSceneDocument, useActionsRegistry,
} from '@weasel-js/core';
import type { DocPages } from '@weasel-js/editor';
import { useCommands } from './commands';
import { ID, createFirstScene } from './document';
import { addBox } from '../27-clipboard/edits';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));

afterEach(() => {
  disk.picks = [];
});

/** Queues a file for the next Open, whose text arrives when `read` or `fail` is called. */
function queueFile(name: string, boxes: number) {
  const scene = createFirstScene();
  for (let i = 0; i < boxes; i++) addBox(scene);
  let read = () => {};
  let fail = () => {};
  const text = new Promise<string>((resolve, reject) => {
    read = () => resolve(JSON.stringify(encodeSceneDocument(scene)));
    fail = () => reject(new Error('unreadable'));
  });
  disk.picks.push({ name, text: () => text });
  return { read, fail };
}

/** Stoat's commands over a new document. */
function commands() {
  const scene = createFirstScene();
  const report = vi.fn();
  const onDocument = vi.fn();
  const { result } = renderHook(() => {
    useCommands({
      scene, pages: { shown: null } as unknown as DocPages, group: ID.group, report, onDocument, onView: () => {},
      canvasSize: { width: 560, height: 320 },
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const settle = (finish: () => void) => act(async () => { finish(); });
  return { scene, report, onDocument, run, settle, boxes: () => scene.childrenOf(ID.lane).length };
}

it.each(['read', 'fail'] as const)('keeps the file chosen last when an earlier one finishes later, by %s', async (late) => {
  const { run, settle, report, onDocument, boxes } = commands();
  const slow = queueFile('slow.json', 3);
  const quick = queueFile('quick.json', 1);
  await run('stoat.open');
  await run('stoat.open');
  await settle(quick.read);
  await settle(slow[late]);
  expect(boxes()).toBe(1);
  expect(report.mock.calls).toEqual([['Opened quick.json, history restored']]);
  expect(onDocument).toHaveBeenCalledTimes(1);
});

it('keeps a new document when a file chosen before it finishes later', async () => {
  const { run, settle, report, onDocument, boxes } = commands();
  const slow = queueFile('slow.json', 3);
  await run('stoat.open');
  await run('stoat.new');
  await settle(slow.read);
  expect(boxes()).toBe(0);
  expect(report.mock.calls).toEqual([['New document']]);
  expect(onDocument).toHaveBeenCalledTimes(1);
});

it('still loads the first file when a second picker is canceled', async () => {
  const { run, settle, boxes } = commands();
  const only = queueFile('only.json', 2);
  await run('stoat.open');
  await run('stoat.open');
  await settle(only.read);
  expect(boxes()).toBe(2);
});

/** Opens a file, readable or not. */
const openOne = async ({ run, settle }: ReturnType<typeof commands>, how: 'read' | 'fail') => {
  const file = queueFile('next.json', 1);
  await run('stoat.open');
  await settle(file[how]);
};

it.each([
  ['New', (stoat: ReturnType<typeof commands>) => stoat.run('stoat.new')],
  ['Open', (stoat: ReturnType<typeof commands>) => openOne(stoat, 'read')],
])('selects nothing in the document %s puts in place, though it has a box with the selected id', async (_, replace) => {
  const stoat = commands();
  stoat.scene.setSelection([ID.work]);
  await replace(stoat);
  expect(stoat.onDocument).toHaveBeenCalledTimes(1);
  expect(stoat.scene.get(ID.work)).toBeDefined();
  expect(stoat.scene.getSelection()).toEqual([]);
});

it('keeps the selection when an Open fails', async () => {
  const stoat = commands();
  stoat.scene.setSelection([ID.work]);
  await openOne(stoat, 'fail');
  expect(stoat.report).toHaveBeenCalledWith('Could not open next.json: unreadable');
  expect(stoat.scene.getSelection()).toEqual([ID.work]);
});

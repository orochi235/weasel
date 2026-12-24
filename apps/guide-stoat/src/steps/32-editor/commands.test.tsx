import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  WeaselProvider, dynamicActionId, encodeSceneDocument, useActionsRegistry, type View,
} from '@weasel-js/core';
import type { DocPages } from '@weasel-js/editor';
import { useCommands } from './commands';
import { ID, createFirstScene } from './document';
import { addBox, addedBoxesOf } from './edits';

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

/** Stoat's commands over a new document, with a view held at `scale`. */
function commands(scale = 1) {
  const scene = createFirstScene();
  let view: View = { x: 0, y: 0, scale: { x: scale, y: scale } };
  const report = vi.fn();
  const onDocument = vi.fn();
  const { result } = renderHook(() => {
    useCommands({
      scene, pages: { shown: null } as unknown as DocPages, group: ID.group, report, onDocument,
      onView: (next) => { view = typeof next === 'function' ? next(view) : next; },
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const settle = (finish: () => void) => act(async () => { finish(); });
  return { scene, report, onDocument, run, settle, scale: () => view.scale.x, boxes: () => addedBoxesOf(scene).length };
}

it.each([
  ['stoat.zoomIn', 1, 1.25], ['stoat.zoomIn', 3.9, 4], ['stoat.zoomIn', 4, 4], ['stoat.zoomIn', 5, 5],
  ['stoat.zoomIn', 0.1, 0.25], ['stoat.zoomOut', 0.26, 0.25], ['stoat.zoomOut', 0.1, 0.1], ['stoat.zoomOut', 5, 4],
])('%s takes a scale of %f to %f', async (id, from, to) => {
  const { run, scale } = commands(from);
  await run(id);
  expect(scale()).toBeCloseTo(to);
});

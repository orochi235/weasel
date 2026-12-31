import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { WeaselProvider, encodeSceneDocument } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import type { DocPages } from '@weasel-js/editor';
import { useCommands } from './commands';
import { ID, createFirstScene } from './document';
import { addBox } from '../27-clipboard/edits';

const disk = vi.hoisted(() => ({ picks: [] as unknown[], picker: null as Promise<unknown> | null }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: () => disk.picker ?? Promise.resolve(disk.picks.shift() ?? null),
}));

afterEach(() => {
  disk.picks = [];
  disk.picker = null;
});

/** Holds the next picker open until `close` hands it back a file, or nothing. */
function slowPicker() {
  let close: (file: unknown) => void = () => {};
  disk.picker = new Promise((resolve) => { close = resolve; });
  return (file: unknown) => {
    disk.picker = null;
    close(file);
  };
}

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
  const clearGuides = vi.fn();
  const { result } = renderHook(() => {
    useCommands({
      scene, canvasSize: { width: 560, height: 320 }, pages: { shown: null } as unknown as DocPages, group: ID.group,
      report, onDocument, clearGuides,
      onView: (next) => { view = typeof next === 'function' ? next(view) : next; },
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const settle = (finish: () => void) => act(async () => { finish(); });
  return { scene, report, onDocument, clearGuides, run, settle, scale: () => view.scale.x, boxes: () => scene.childrenOf(ID.lane).length };
}

it.each([
  ['stoat.zoomIn', 1, 1.25], ['stoat.zoomIn', 3.9, 4], ['stoat.zoomIn', 4, 4], ['stoat.zoomIn', 5, 5],
  ['stoat.zoomIn', 0.1, 0.25], ['stoat.zoomOut', 0.26, 0.25], ['stoat.zoomOut', 0.1, 0.1], ['stoat.zoomOut', 5, 4],
])('%s takes a scale of %f to %f', async (id, from, to) => {
  const { run, scale } = commands(from);
  await run(id);
  expect(scale()).toBeCloseTo(to);
});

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

it.each(['a file', 'nothing'] as const)('keeps a new document when a picker open before it hands back %s', async (handed) => {
  const { run, settle, report, onDocument, boxes } = commands();
  const close = slowPicker();
  await run('stoat.open');
  await run('stoat.new');
  // A file that would fail to parse, so a late load would report it.
  await settle(() => close(handed === 'a file' ? { name: 'slow.json', text: () => Promise.resolve('') } : null));
  expect(boxes()).toBe(0);
  expect(report.mock.calls).toEqual([['New document']]);
  expect(onDocument).toHaveBeenCalledTimes(1);
});

it.each(['stoat.new', 'stoat.open'])('%s leaves nothing selected and drops the guides', async (id) => {
  const { scene, run, settle, clearGuides } = commands();
  const file = queueFile('other.json', 1);
  if (id === 'stoat.new') disk.picks = [];
  scene.setSelection([ID.start]);
  await run(id);
  if (id === 'stoat.open') await settle(file.read);
  expect(scene.getSelection()).toEqual([]);
  expect(clearGuides).toHaveBeenCalledTimes(1);
});

it('keeps the selection and the guides when an Open fails', async () => {
  const { scene, run, settle, clearGuides } = commands();
  const file = queueFile('bad.json', 1);
  scene.setSelection([ID.start]);
  await run('stoat.open');
  await settle(file.fail);
  expect(scene.getSelection()).toEqual([ID.start]);
  expect(clearGuides).not.toHaveBeenCalled();
});

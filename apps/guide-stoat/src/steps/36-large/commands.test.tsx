import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HOME_VIEW, WeaselProvider, encodeSceneDocument, fitViewToPage } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import type { DocPages } from '@weasel-js/editor';
import { FIT, useCommands } from './commands';
import { ID, createFirstScene } from './document';
import { addBox } from './edits';

const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', async (original) => ({
  ...await original<typeof import('@weasel-js/storage')>(),
  pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));

// The size of the large document is not what is tested here, so an empty one stands in, loaded the same way.
vi.mock('./large', async (original) => ({
  ...await original<typeof import('./large')>(),
  loadLargeDocument: (scene: ReturnType<typeof createFirstScene>) => scene.loadState(createFirstScene().toJSON()),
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

/** The world box the view is held to, as Stoat's pan limit is. */
const PAN_LIMIT = { x: -200, y: -200, width: 1600, height: 700 };

/** Stoat's commands over a new document, the main canvas's view starting at `start`. */
function commands(
  start: View = { x: 0, y: 0, scale: { x: 1, y: 1 } }, pages = { shown: null } as unknown as DocPages,
  measured = { width: 560, height: 320 },
) {
  const scene = createFirstScene();
  const report = vi.fn();
  const onDocument = vi.fn();
  const clearGuides = vi.fn();
  let view = start;
  const onView = (next: View | ((last: View) => View)) => { view = typeof next === 'function' ? next(view) : next; };
  const { result } = renderHook(() => {
    useCommands({
      scene, pages, group: ID.group, report, onDocument, clearGuides, onView,
      measureCanvas: () => measured, panLimit: PAN_LIMIT,
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const settle = (finish: () => void) => act(async () => { finish(); });
  const enabled = (id: string) => result.current!.list().find((action) => action.id === id)?.enabled?.({});
  return {
    scene, report, onDocument, clearGuides, run, settle, enabled, view: () => view,
    boxes: () => scene.childrenOf(ID.lane).length,
  };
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

it.each([
  ['New', 'stoat.new', 'New document'], ['Open large document', 'stoat.openLarge', 'Opened 50,000 boxes'],
])('keeps the document %s made when a file chosen before it finishes later', async (_, id, status) => {
  const { run, settle, report, onDocument, boxes } = commands();
  const slow = queueFile('slow.json', 3);
  await run('stoat.open');
  await run(id);
  await settle(slow.read);
  expect(boxes()).toBe(0);
  expect(report.mock.calls).toEqual([[status]]);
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

it.each(['stoat.moveGroup', 'stoat.turnGroup'])('%s refuses a mark that holds the group\'s id', async (id) => {
  const { scene, run, enabled } = commands();
  expect(enabled(id)).toBe(true);
  scene.remove(ID.group);
  scene.add({
    id: ID.group, parent: ID.page1, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'backdrop', fill: { paint: { color: '#000000' } } },
  });
  const before = scene.historyEntries().length;
  expect(enabled(id)).toBe('The group is gone');
  await run(id);
  expect(scene.get(ID.group)?.pose).toEqual({ x: 0, y: 0, width: 120, height: 80 });
  expect(scene.historyEntries()).toHaveLength(before);
});

const at = (scale: number, x = 0, y = 0): View => ({ x, y, scale: { x: scale, y: scale } });

it('zooms in and out within the canvas\'s own range, to 800%', async () => {
  const fromSix = commands(at(6));
  await fromSix.run('stoat.zoomIn');
  expect(fromSix.view().scale.x).toBeCloseTo(7.5);
  const fromEight = commands(at(8));
  await fromEight.run('stoat.zoomOut');
  expect(fromEight.view().scale.x).toBeCloseTo(6.4);
  await fromEight.run('stoat.zoomIn');
  await fromEight.run('stoat.zoomIn');
  expect(fromEight.view().scale.x).toBeCloseTo(8);
});

it('holds a zoom command to the pan limit', async () => {
  const { run, view } = commands(at(1, PAN_LIMIT.x, 0));
  await run('stoat.zoomOut');
  expect(view().scale.x).toBeCloseTo(0.8);
  expect(view().x).toBe(PAN_LIMIT.x);
});

it.each([['New', 'stoat.new'], ['Open large document', 'stoat.openLarge']])(
  '%s leaves nothing selected and drops the guides', async (_, id) => {
    const { scene, run, clearGuides } = commands();
    scene.setSelection([ID.work]);
    await run(id);
    expect(scene.getSelection()).toEqual([]);
    expect(clearGuides).toHaveBeenCalledTimes(1);
  },
);

it('resets the selection and the guides on an Open only once it loads', async () => {
  const { scene, run, settle, clearGuides } = commands();
  scene.setSelection([ID.work]);
  const failing = queueFile('bad.json', 1);
  await run('stoat.open');
  await settle(failing.fail);
  expect(scene.getSelection()).toEqual([ID.work]);
  expect(clearGuides).not.toHaveBeenCalled();
  const good = queueFile('good.json', 1);
  await run('stoat.open');
  await settle(good.read);
  expect(scene.getSelection()).toEqual([]);
  expect(clearGuides).toHaveBeenCalledTimes(1);
});

it('refuses Fit page, saying why, in a document with no pages', () => {
  expect(commands().enabled('stoat.fitPage')).toBe('The document has no pages');
});

it('fits the page to the canvas as it is laid out when Fit page runs, not as it last rendered', async () => {
  const page = { id: 'page-1', index: 0, x: 0, y: 0, width: 800, height: 600 };
  const measured = { width: 300, height: 200 };
  const { run, view } = commands(HOME_VIEW, { shown: page } as unknown as DocPages, measured);
  await run('stoat.fitPage');
  expect(view()).toEqual(fitViewToPage(page, measured, HOME_VIEW, FIT));
});

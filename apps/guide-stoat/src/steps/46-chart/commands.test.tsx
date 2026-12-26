import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  HOME_VIEW, WeaselProvider, dynamicActionId, encodeSceneDocument, pageRunOf, useActionsRegistry, type View,
} from '@weasel-js/core';
import { usePages, type DocPages } from '@weasel-js/editor';
import { useCommands } from './commands';
import { ID, createBlankScene, createFirstScene } from './document';
import { addBox } from './edits';
import { CANVAS } from '../03-view/page';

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

/** Stoat's commands over a new document. */
function commands() {
  const scene = createFirstScene();
  const report = vi.fn();
  const onDocument = vi.fn();
  const { result } = renderHook(() => {
    useCommands({
      scene, pages: { shown: null } as unknown as DocPages, group: ID.group, report, onDocument, onView: () => {},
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

/** Stoat's commands with its real pages, over `scene` as a view shows it. */
function paged(scene = createFirstScene(), from: View = HOME_VIEW) {
  const { result, rerender } = renderHook(() => {
    const [view, onView] = useState(from);
    const pages = usePages(scene, view, CANVAS, onView);
    useCommands({ scene, pages, group: ID.group, report: () => {}, onDocument: () => {}, onView });
    return { registry: useActionsRegistry()!, pages, onView };
  }, { wrapper: WeaselProvider });
  return {
    scene,
    pages: () => result.current.pages,
    look: (view: View) => act(() => result.current.onView(view)),
    enabled: (id: string) => {
      rerender();
      return result.current.registry.list().find((action) => action.id === id)!.enabled!({} as never);
    },
    run: (id: string) => {
      let ran = false;
      act(() => { ran = result.current.registry.trigger(dynamicActionId(id)); });
      return ran;
    },
  };
}
const PASTEBOARD: View = { ...HOME_VIEW, x: 5000, y: 5000 };
const ON_ONE_PAGE = ['stoat.addChart', 'stoat.export.svg', 'stoat.export.png'];

it('refuses to add a chart or export a page with the view off every page, and Fit page goes back to the last', () => {
  const { scene, pages, look, enabled, run } = paged();
  for (const id of ON_ONE_PAGE) expect(enabled(id)).toBe(true);
  look(PASTEBOARD);
  const before = scene.getVersion();
  for (const id of ON_ONE_PAGE) {
    expect(enabled(id)).toBe('No page is in view');
    expect(run(id)).toBe(false);
  }
  expect(scene.getVersion()).toBe(before);
  expect(run('stoat.fitPage')).toBe(true);
  expect(pages().current).toBe('page-1');
});

it('refuses Fit page and Pages as PDF in a document with no pages', () => {
  const { enabled, run } = paged(createBlankScene());
  expect(enabled('stoat.fitPage')).toBe('There are no pages');
  expect(run('stoat.fitPage')).toBe(false);
  expect(enabled('stoat.export.pdf')).toBe('The document has no pages');
  expect(run('stoat.export.pdf')).toBe(false);
});

it.each<[string, string, (scene: ReturnType<typeof createFirstScene>) => void]>([
  ['the page', 'The page is locked', (scene) => scene.setLocked(ID.page1, true)],
  ['the page run', 'The page is locked', (scene) => scene.setLocked(pageRunOf(scene)!, true)],
  ['the boxes layer', 'The boxes layer is locked', (scene) => scene.setLayerLocked('boxes', true)],
])('refuses to add a chart while %s is locked, and still exports', (_, reason, lock) => {
  const { scene, enabled, run } = paged();
  act(() => lock(scene));
  const before = scene.getVersion();
  expect(enabled('stoat.addChart')).toBe(reason);
  expect(run('stoat.addChart')).toBe(false);
  expect(scene.getVersion()).toBe(before);
  expect(enabled('stoat.export.svg')).toBe(true);
});

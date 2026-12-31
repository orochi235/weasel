import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { HOME_VIEW, WeaselProvider, encodeSceneDocument, pageRunOf, useEnteredGroup } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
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
  const clearGuides = vi.fn();
  const { result } = renderHook(() => {
    useCommands({
      scene, pages: { shown: null } as unknown as DocPages, group: ID.group, report, onDocument, view: HOME_VIEW, onView: () => {},
      canvasSize: CANVAS, clearGuides,
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const settle = (finish: () => void) => act(async () => { finish(); });
  return { scene, report, onDocument, clearGuides, run, settle, boxes: () => scene.childrenOf(ID.lane).length };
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
    useCommands({
      scene, pages, group: ID.group, report: () => {}, onDocument: () => {}, view, onView, canvasSize: CANVAS,
      clearGuides: () => {},
    });
    return { registry: useActionsRegistry()!, pages, onView, view };
  }, { wrapper: WeaselProvider });
  return {
    scene,
    pages: () => result.current.pages,
    look: (view: View) => act(() => result.current.onView(view)),
    view: () => result.current.view,
    enabled: (id: string, params?: Record<string, unknown>) => {
      rerender();
      const action = result.current.registry.list().find((a) => a.id === id)!;
      return action.enabled!({} as never, undefined, undefined, params as never);
    },
    run: (id: string, params?: Record<string, unknown>) => {
      let ran = false;
      act(() => { ran = result.current.registry.trigger(dynamicActionId(id), params as never); });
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

it.each<[string, string, (scene: ReturnType<typeof createFirstScene>) => void]>([
  ['the page', 'The page is hidden', (scene) => scene.setHidden(ID.page1, true)],
  ['the page run', 'The page is hidden', (scene) => scene.setHidden(pageRunOf(scene)!, true)],
  ['the boxes layer', 'The boxes layer is hidden', (scene) => scene.setLayerVisible('boxes', false)],
])('refuses to add a chart while %s is hidden, rather than add it out of sight', (_, reason, hide) => {
  const { scene, enabled, run } = paged();
  act(() => hide(scene));
  const before = scene.getVersion();
  expect(enabled('stoat.addChart')).toBe(reason);
  expect(run('stoat.addChart')).toBe(false);
  expect(scene.getVersion()).toBe(before);
});

/** The charts on a page, by the id of its page's node. */
const chartsOn = (scene: ReturnType<typeof createFirstScene>, page: string) => (
  scene.childrenOf(page as never).filter((id) => (scene.get(id)?.data as { plot?: unknown } | undefined)?.plot)
);

it('adds a chart to the page a context menu opened on, not the page the main canvas shows', () => {
  const { scene, pages, enabled, run } = paged();
  const second = pages().placed[1]!;
  const on = { world: { x: second.x + 10, y: second.y + 10 } };
  expect(pages().shown?.id).toBe('page-1');
  expect(enabled('stoat.addChart', on)).toBe(true);
  expect(run('stoat.addChart', on)).toBe(true);
  expect(chartsOn(scene, ID.page2)).toHaveLength(1);
  expect(chartsOn(scene, ID.page1)).toHaveLength(0);
  // Off every page, the menu's point leaves the page in view.
  expect(run('stoat.addChart', { world: { x: -5000, y: -5000 } })).toBe(true);
  expect(chartsOn(scene, ID.page1)).toHaveLength(1);
});

it.each<[string, string, (scene: ReturnType<typeof createFirstScene>) => void]>([
  ['locked', 'The page is locked', (scene) => scene.setLocked(ID.page2, true)],
  ['hidden', 'The page is hidden', (scene) => scene.setHidden(ID.page2, true)],
])('refuses a context menu on a %s page the main canvas does not show', (_, reason, change) => {
  const { scene, pages, enabled, run } = paged();
  const second = pages().placed[1]!;
  const on = { world: { x: second.x + 10, y: second.y + 10 } };
  act(() => change(scene));
  const before = scene.getVersion();
  expect(enabled('stoat.addChart', on)).toBe(reason);
  expect(run('stoat.addChart', on)).toBe(false);
  expect(scene.getVersion()).toBe(before);
  expect(enabled('stoat.addChart')).toBe(true);
});

it('zooms in past 400% to the canvas\'s own most, and out no further than its least', () => {
  const at = (scale: number): View => ({ ...HOME_VIEW, scale: { x: scale, y: scale } });
  const { look, view, run } = paged();
  look(at(5));
  run('stoat.zoomIn');
  expect(view().scale.x).toBeCloseTo(6.25);
  look(at(8));
  run('stoat.zoomIn');
  expect(view().scale.x).toBeCloseTo(8);
  look(at(0.02));
  run('stoat.zoomOut');
  expect(view().scale.x).toBeCloseTo(0.02);
});

it.each([['New', 'stoat.new'], ['Open large document', 'stoat.openLarge'], ['Open', 'stoat.open']])(
  '%s leaves the group it entered, drops the selection, and clears the guides',
  async (_, id) => {
    const { scene, run, settle, clearGuides } = commands();
    const file = id === 'stoat.open' ? queueFile('next.json', 1) : null;
    useEnteredGroup(scene).enter(ID.group);
    scene.setSelection([ID.start]);
    await run(id);
    if (file) await settle(file.read);
    expect(useEnteredGroup(scene).get()).toBeNull();
    expect(scene.getSelection()).toEqual([]);
    expect(clearGuides).toHaveBeenCalledTimes(1);
  },
);

it('keeps the entered group, the selection, and the guides through an Open that fails', async () => {
  const { scene, run, settle, clearGuides } = commands();
  const file = queueFile('bad.json', 1);
  useEnteredGroup(scene).enter(ID.group);
  scene.setSelection([ID.start]);
  await run('stoat.open');
  await settle(file.fail);
  expect(useEnteredGroup(scene).get()).toBe(ID.group);
  expect(scene.getSelection()).toEqual([ID.start]);
  expect(clearGuides).not.toHaveBeenCalled();
});

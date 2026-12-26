import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  WeaselProvider, addPage, createScene, dynamicActionId, pageNodeOf, placedPagesOf, useActionsRegistry,
  type RectPose, type SceneCanvasApi, type View,
} from '@weasel-js/core';
import { useCommands } from './commands';
import { ID, STOAT_SCENE } from './document';
import { viewForPage } from './pages';
import type { StoatData, StoatLayer } from './model';

/** Stoat's commands over a new document, with no canvas mounted. */
function commands() {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const report = vi.fn();
  const { result } = renderHook(() => {
    useCommands({ scene, canvas: null, pages: [], group: ID.group, report });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const enabled = (id: string) => result.current!.list().find((action) => action.id === id)?.enabled?.({});
  return { scene, report, run, enabled };
}

it.each(['stoat.moveGroup', 'stoat.turnGroup'])('%s refuses a mark that holds the group\'s id', async (id) => {
  const { scene, run, enabled } = commands();
  expect(enabled(id)).toBe(true);
  scene.remove(ID.group);
  scene.add({
    id: ID.group, parent: ID.page1, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#000000' } }, stroke: { paint: { color: '#000000' }, width: 1 } },
  });
  const before = scene.historyEntries().length;
  expect(enabled(id)).toBe('The group is gone');
  await run(id);
  expect(scene.get(ID.group)?.pose).toEqual({ x: 0, y: 0, width: 120, height: 80 });
  expect(scene.historyEntries()).toHaveLength(before);
});

/** Stoat's commands over a three-page document on a canvas 800 by 600, choosing among the pages `hidden` leaves shown,
 *  as `Stoat.tsx` hands them its `shownPages`. */
function paged(hidden: readonly string[]) {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  addPage(scene, { id: 'page-3', width: 600, height: 400 });
  for (const id of hidden) scene.setHidden(pageNodeOf(scene, id)!, true);
  const pages = placedPagesOf(scene).filter((page) => !hidden.includes(page.id));
  const size = { width: 800, height: 600 };
  let view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const canvas = {
    getSurfaceRect: () => size, element: null, setView: (next: View | ((v: View) => View)) => {
      view = typeof next === 'function' ? next(view) : next;
    },
  } as unknown as SceneCanvasApi;
  const { result } = renderHook(() => {
    useCommands({ scene, canvas, pages, group: ID.group, report: vi.fn() });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const fitted = (id: string) => viewForPage(placedPagesOf(scene).find((page) => page.id === id)!, size, view);
  return { run, view: () => view, fitted, goTo: (id: string) => { view = fitted(id); } };
}

it('steps Next page over a hidden middle page', async () => {
  const { run, view, fitted, goTo } = paged(['page-2']);
  goTo('page-1');
  await run('stoat.nextPage');
  expect(view()).toEqual(fitted('page-3'));
});

it('steps Next page from a hidden page in view onto a shown one', async () => {
  const { run, view, fitted, goTo } = paged(['page-2']);
  goTo('page-2');
  await run('stoat.nextPage');
  expect(view()).not.toEqual(fitted('page-2'));
  expect([fitted('page-1'), fitted('page-3')]).toContainEqual(view());
});

it('keeps the view for Fit page and Next page with every page hidden', async () => {
  const { run, view } = paged(['page-1', 'page-2', 'page-3']);
  const before = view();
  await run('stoat.fitPage');
  await run('stoat.nextPage');
  expect(view()).toBe(before);
});

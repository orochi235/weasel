import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  WeaselProvider, createScene, dynamicActionId, placedPagesOf, useActionsRegistry,
  type PlacedPage, type RectPose, type SceneCanvasApi, type View,
} from '@weasel-js/core';
import { useCommands, type FitView } from './commands';
import { useShownPages } from './paper';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

/** A canvas `width` × 400 CSS pixels whose camera has measured that size, showing `view`. */
function canvasAt(view: View, width = 170) {
  let now = view;
  const canvas = {
    element: null,
    getSurfaceRect: () => ({ x: 0, y: 0, width, height: 400 }),
    getView: () => now,
    setView: (next: View | ((base: View) => View)) => { now = typeof next === 'function' ? next(now) : next; },
  } as unknown as SceneCanvasApi;
  return { canvas, view: () => now, size: { width, height: 400 } };
}

/** Stoat's commands over a new document, with no canvas mounted unless one is given. `pages` are the ones the
 *  commands choose from, and a fit is taken at once at the canvas's size. */
function commands(
  { canvas = null, pages = [] }: { canvas?: ReturnType<typeof canvasAt> | null; pages?: readonly PlacedPage[] } = {},
) {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const report = vi.fn();
  const fitView: FitView = (fit) => canvas?.canvas.setView((view) => fit(view, canvas.size));
  const { result } = renderHook(() => {
    useCommands({ scene, canvas: canvas?.canvas ?? null, pages, fitView, group: ID.group, report, didLoad: () => {} });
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

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const at = (scale: number): View => ({ x: 0, y: 0, scale: { x: scale, y: scale } });

it.each([['Zoom out', 'stoat.zoomOut', 0.23], ['Zoom in', 'stoat.zoomIn', 5]])(
  '%s leaves a view already past its limit where it is', async (_, id, scale) => {
    const canvas = canvasAt(at(scale));
    const { run } = commands({ canvas });
    await run(id);
    expect(canvas.view().scale.x).toBe(scale);
  },
);

it('zooms out one step from inside the limits', async () => {
  const canvas = canvasAt(HOME);
  const { run } = commands({ canvas });
  await run('stoat.zoomOut');
  expect(canvas.view().scale.x).toBeCloseTo(0.8);
});

it.each(['stoat.fitPage', 'stoat.nextPage'])('%s refuses while no page is shown', (id) => {
  expect(commands().enabled(id)).toBe('No page is shown');
});

it('skips a hidden page: Next page from the first, with the second hidden, fits the first again', async () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  scene.setHidden(ID.page2, true);
  const { result: shown } = renderHook(() => useShownPages(scene, placedPagesOf(scene)));
  expect(shown.current.map((page) => page.id)).toEqual(['page-1']);
  const canvas = canvasAt(HOME, 400);
  const { run, enabled } = commands({ canvas, pages: shown.current });
  expect(enabled('stoat.nextPage')).toBe(true);
  await run('stoat.nextPage');
  const first = canvas.view();
  await run('stoat.fitPage');
  expect(canvas.view()).toEqual(first);
  // Page 1 sits at the world's origin, 600 wide: fitted, its middle is the canvas's.
  expect(300 * first.scale.x - first.x * first.scale.x).toBeCloseTo(200);
});

it('leaves nothing to show when every page is hidden', () => {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  scene.setHidden(ID.page1, true);
  scene.setHidden(ID.page2, true);
  const { result: shown } = renderHook(() => useShownPages(scene, placedPagesOf(scene)));
  expect(shown.current).toEqual([]);
  expect(commands({ pages: shown.current }).enabled('stoat.fitPage')).toBe('No page is shown');
});

import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WeaselProvider, type PlacedPage } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import type { DocPages } from '@weasel-js/editor';
import { useCommands } from './commands';
import { ID, createFirstScene } from './document';

// The size of the large document is not what is tested here, so an empty one stands in, loaded the same way.
vi.mock('../36-large/large', async (original) => ({
  ...await original<typeof import('../36-large/large')>(),
  loadLargeDocument: (scene: ReturnType<typeof createFirstScene>) => scene.loadState(createFirstScene().toJSON()),
}));

/** The world box the view is held to, as Stoat's pan limit is. */
const PAN_LIMIT = { x: -200, y: -200, width: 1600, height: 700 };
const PAGE_1: PlacedPage = { id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300 } as PlacedPage;
const PAGE_2: PlacedPage = { id: 'page-2', index: 1, x: 640, y: 0, width: 600, height: 300 } as PlacedPage;

/** Chapter 40's commands over its first document: the view starting at `start`, the pages laid out as `placed` with
 *  the view on `current`, and the canvas drawing `shown` of them. */
function commands(given: {
  start?: View; placed?: readonly PlacedPage[]; current?: PlacedPage | null; shown?: readonly PlacedPage[];
} = {}) {
  const start = given.start ?? { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const placed = given.placed ?? [PAGE_1, PAGE_2];
  const shown = given.shown ?? placed;
  // As the frame answers it: a hidden page is never the current one.
  const viewed = given.current === undefined ? PAGE_1 : given.current;
  const current = viewed && shown.includes(viewed) ? viewed : null;
  const scene = createFirstScene();
  const clearGuides = vi.fn();
  let view = start;
  const onView = (next: View | ((last: View) => View)) => { view = typeof next === 'function' ? next(view) : next; };
  const pages = { placed, current: current?.id ?? null, shown: current ?? shown.at(-1) ?? null } as unknown as DocPages;
  const { result } = renderHook(() => {
    useCommands({
      scene, view: start, onView, pages, shownPages: shown, group: ID.group, report: () => {}, onDocument: () => {}, clearGuides,
      measureCanvas: () => ({ width: 560, height: 320 }), panLimit: PAN_LIMIT,
    });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const enabled = (id: string) => result.current!.list().find((action) => action.id === id)?.enabled?.({});
  return { scene, clearGuides, run, enabled, view: () => view };
}

const EXPORTS = ['stoat.export.svg', 'stoat.export.png', 'stoat.export.pdf'];

it('exports the page in view, and every page as a PDF, while they are shown', () => {
  const { enabled } = commands();
  expect(EXPORTS.map(enabled)).toEqual([true, true, true]);
});

it('refuses SVG and PNG when the page in view is hidden, and writes a PDF of the pages still shown', () => {
  const { enabled } = commands({ shown: [PAGE_2] });
  expect(EXPORTS.map(enabled)).toEqual(['The page is hidden', 'The page is hidden', true]);
});

it('refuses every export when every page is hidden', () => {
  const { enabled } = commands({ shown: [] });
  expect(EXPORTS.map(enabled)).toEqual(['The page is hidden', 'The page is hidden', 'Every page is hidden']);
});

it('refuses every export, and Fit page, in a document with no pages', () => {
  const { enabled } = commands({ placed: [], current: null });
  expect(EXPORTS.map(enabled)).toEqual(['No page is in view', 'No page is in view', 'The document has no pages']);
  expect(enabled('stoat.fitPage')).toBe('The document has no pages');
});

const at = (scale: number, x = 0, y = 0): View => ({ x, y, scale: { x: scale, y: scale } });

it("zooms in and out within the canvas's own range, to 800%", async () => {
  const fromSix = commands({ start: at(6) });
  await fromSix.run('stoat.zoomIn');
  expect(fromSix.view().scale.x).toBeCloseTo(7.5);
  const fromEight = commands({ start: at(8) });
  await fromEight.run('stoat.zoomIn');
  expect(fromEight.view().scale.x).toBeCloseTo(8);
});

it('holds a zoom command to the pan limit', async () => {
  const { run, view } = commands({ start: at(1, PAN_LIMIT.x, 0) });
  await run('stoat.zoomOut');
  expect(view().scale.x).toBeCloseTo(0.8);
  expect(view().x).toBe(PAN_LIMIT.x);
});

it.each([['New', 'stoat.new'], ['Open large document', 'stoat.openLarge']])(
  '%s leaves nothing selected, with no history entry for it, and drops the guides', async (_, id) => {
    const { scene, run, clearGuides } = commands();
    scene.setSelection([ID.work]);
    await run(id);
    expect(scene.getSelection()).toEqual([]);
    expect(scene.historyEntries()).toHaveLength(0);
    expect(clearGuides).toHaveBeenCalledTimes(1);
  },
);

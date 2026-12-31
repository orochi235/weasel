import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { HOME_VIEW, WeaselProvider, fitViewToPage, pageRunOf, placedPagesOf, useEnteredGroup } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import { usePages } from '@weasel-js/editor';
import { plotRootOf } from '@weasel-js/plot';
import { FIT, useCommands } from './commands';
import { addChart } from './chart';
import { ID, createBlankScene, createFirstScene } from './document';
import { LEAST_ZOOM } from './large';
import { CANVAS } from '../03-view/page';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Stoat's commands with its real pages, over `scene` as the home view shows it. */
function paged(scene: StoatScene = createFirstScene(), measured: { width: number; height: number } = CANVAS) {
  const reports: string[] = [];
  const clearGuides = vi.fn();
  const { result, rerender } = renderHook(() => {
    const [view, onView] = useState<View>(HOME_VIEW);
    const pages = usePages(scene, view, CANVAS, onView, FIT);
    useCommands({
      scene, pages, measureCanvas: () => measured, group: ID.group, report: (line) => reports.push(line),
      onDocument: () => {}, clearGuides, view, onView,
    });
    return { actions: useActionsRegistry()!, view, onView };
  }, { wrapper: WeaselProvider });
  return {
    scene,
    reports,
    clearGuides,
    view: () => result.current.view,
    setView: (view: View) => act(() => result.current.onView(view)),
    enabled: (id: string) => {
      rerender();
      return result.current.actions.list().find((action) => action.id === id)!.enabled!({} as never);
    },
    run: (id: string) => {
      let ran = false;
      act(() => { ran = result.current.actions.trigger(dynamicActionId(id)); });
      return ran;
    },
  };
}

/** The charts on the scene: the nodes holding a chart's spec. */
const chartsIn = (scene: StoatScene) => [...scene.nodes.values()].filter((node) => plotRootOf(node) !== null);

it.each<[string, string, (scene: StoatScene) => void]>([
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

it('adds one chart, as one entry, to an unlocked page', () => {
  const { scene, enabled, run } = paged();
  expect(enabled('stoat.addChart')).toBe(true);
  const entries = scene.historyEntries().length;
  expect(run('stoat.addChart')).toBe(true);
  expect(chartsIn(scene)).toHaveLength(1);
  expect(scene.historyEntries()).toHaveLength(entries + 1);
});

it('leaves nothing selected or entered when New replaces the document, and drops the guides', () => {
  const { scene, run, clearGuides } = paged();
  act(() => {
    useEnteredGroup(scene).enter(ID.group);
    scene.setSelection([ID.start]);
  });
  expect(run('stoat.new')).toBe(true);
  expect(useEnteredGroup(scene).get()).toBeNull();
  expect(scene.getSelection()).toEqual([]);
  expect(clearGuides).toHaveBeenCalledTimes(1);
});

it('replaces a refused Auto layout on the status line with what the next run moved', () => {
  const { scene, reports, run } = paged();
  const shift = (x: number, y: number) => act(() => {
    const pose = scene.get(ID.start)!.pose;
    scene.batch('Move', () => scene.setPose(ID.start, { ...pose, x: pose.x + x, y: pose.y + y }));
  });
  // Start moved right: laid out from there, the row runs off the page.
  shift(160, 0);
  expect(run('stoat.autoLayout')).toBe(true);
  expect(reports.at(-1)).toBe('Auto layout would not fit on the page');
  // Back, but out of line with the others.
  shift(-160, 20);
  expect(run('stoat.autoLayout')).toBe(true);
  expect(reports.at(-1)).toBe('Auto layout moved 1 box');
  expect(run('stoat.autoLayout')).toBe(true);
  expect(reports.at(-1)).toBe('The page is already laid out');
});

it('refuses to add a chart to a hidden page, and the helper writes nothing for a refused page', () => {
  const { scene, enabled } = paged();
  act(() => scene.setHidden(ID.page1, true));
  expect(enabled('stoat.addChart')).toBe('The page is hidden');
  act(() => { scene.setHidden(ID.page1, false); scene.setLayerLocked('boxes', true); });
  const before = scene.getVersion();
  expect(addChart(scene, placedPagesOf(scene)[0]!)).toBeNull();
  expect(scene.getVersion()).toBe(before);
});

const IN_VIEW = ['stoat.export.svg', 'stoat.export.png', 'stoat.addChart', 'stoat.autoLayout'];

it('says the page is hidden, not that none is in view, while the view is on a hidden page', () => {
  const { scene, enabled } = paged();
  act(() => scene.setHidden(ID.page1, true));
  for (const id of IN_VIEW) expect(enabled(id)).toBe('The page is hidden');
});

it('acts on the page in view, refuses on the pasteboard, and still fits the last page from there', () => {
  const { enabled, setView } = paged();
  for (const id of [...IN_VIEW, 'stoat.export.pdf', 'stoat.fitPage']) expect(enabled(id)).toBe(true);
  // Far off every page: the canvas shows only the pasteboard.
  setView({ x: -50_000, y: -50_000, scale: { x: 1, y: 1 } });
  for (const id of IN_VIEW) expect(enabled(id)).toBe('No page is in view');
  expect(enabled('stoat.export.pdf')).toBe(true);
  expect(enabled('stoat.fitPage')).toBe(true);
});

it('refuses every page command in a document with no pages', () => {
  const { enabled } = paged(createBlankScene());
  for (const id of IN_VIEW) expect(enabled(id)).toBe('No page is in view');
  expect(enabled('stoat.export.pdf')).toBe('The document has no pages');
  expect(enabled('stoat.fitPage')).toBe('The document has no pages');
});

it.each([
  ['zooms in from 500%, inside the canvas\'s own range', 'stoat.zoomIn', 5, 6.25],
  ['stops zooming in at the canvas\'s 800%', 'stoat.zoomIn', 8, 8],
  ['stops zooming out at the floor', 'stoat.zoomOut', LEAST_ZOOM, LEAST_ZOOM],
])('%s', (_, id, from, to) => {
  const { view, setView, run } = paged();
  setView({ x: 0, y: 0, scale: { x: from, y: from } });
  expect(run(id)).toBe(true);
  expect(view().scale.x).toBeCloseTo(to);
});

it('fits the page to the canvas as it is laid out when Fit page runs, not as it last rendered', () => {
  const measured = { width: 300, height: 200 };
  const { scene, view, run } = paged(createFirstScene(), measured);
  expect(run('stoat.fitPage')).toBe(true);
  const page = placedPagesOf(scene)[0]!;
  expect(view()).toEqual(fitViewToPage(page, measured, HOME_VIEW, FIT));
});

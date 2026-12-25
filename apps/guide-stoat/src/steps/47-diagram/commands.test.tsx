import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';
import {
  HOME_VIEW, WeaselProvider, dynamicActionId, pageRunOf, useActionsRegistry, type View,
} from '@weasel-js/core';
import { usePages } from '@weasel-js/editor';
import { plotRootOf } from '@weasel-js/plot';
import { useCommands } from './commands';
import { ID, createFirstScene } from './document';
import { CANVAS } from '../03-view/page';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Stoat's commands with its real pages, over `scene` as the home view shows it. */
function paged(scene: StoatScene = createFirstScene()) {
  const reports: string[] = [];
  const { result, rerender } = renderHook(() => {
    const [view, onView] = useState<View>(HOME_VIEW);
    const pages = usePages(scene, view, CANVAS, onView);
    useCommands({
      scene, pages, canvasSize: CANVAS, group: ID.group, report: (line) => reports.push(line), onDocument: () => {},
      onView,
    });
    return useActionsRegistry()!;
  }, { wrapper: WeaselProvider });
  return {
    scene,
    reports,
    enabled: (id: string) => {
      rerender();
      return result.current.list().find((action) => action.id === id)!.enabled!({} as never);
    },
    run: (id: string) => {
      let ran = false;
      act(() => { ran = result.current.trigger(dynamicActionId(id)); });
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

import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WeaselProvider, createScene, dynamicActionId, pageRunOf, pagesOf, useActionsRegistry, type RectPose } from '@weasel-js/core';
import { useCommands } from './commands';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

/** Stoat's commands over a new document, with no canvas mounted: the copy steps 27, 28, and 31 share. */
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

it('refuses Add page while the page run is locked, and adds one beside a locked page', async () => {
  const { scene, run, enabled } = commands();
  scene.setLocked(pageRunOf(scene)!, true);
  expect(enabled('stoat.addPage')).toBe('The pages are locked');
  await run('stoat.addPage');
  expect(pagesOf(scene)?.pages).toHaveLength(2);
  scene.setLocked(pageRunOf(scene)!, false);
  scene.setLocked(ID.page1, true);
  expect(enabled('stoat.addPage')).toBe(true);
  await run('stoat.addPage');
  expect(pagesOf(scene)?.pages).toHaveLength(3);
});

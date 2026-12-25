import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WeaselProvider, createScene, dynamicActionId, useActionsRegistry, type RectPose } from '@weasel-js/core';
import { useCommands } from './commands';
import { ID, STOAT_SCENE } from './document';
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

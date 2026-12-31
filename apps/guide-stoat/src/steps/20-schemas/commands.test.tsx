import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WeaselProvider, asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useCommands } from '../18-picking/commands';
import type { StoatData, StoatLayer } from '../18-picking/model';

const GROUP = asNodeId('group');
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } };

/** Stoat's commands over a scene holding `group` as the given kind, with no canvas mounted. */
function commands(kind: 'group' | 'mark') {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add(kind === 'group'
    ? { id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'group' } }
    : { id: GROUP, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 }, data: BOX });
  const { result } = renderHook(() => {
    useCommands({ scene, canvas: null, group: GROUP, report: vi.fn(), didLoad: vi.fn() });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const enabled = (id: string) => result.current!.list().find((action) => action.id === id)?.enabled?.({});
  return { scene, run, enabled };
}

it.each(['stoat.moveGroup', 'stoat.turnGroup'])('%s refuses a mark that holds the group\'s id', async (id) => {
  expect(commands('group').enabled(id)).toBe(true);
  const { scene, run, enabled } = commands('mark');
  const before = scene.historyEntries().length;
  expect(enabled(id)).toBe('The group is gone');
  await run(id);
  expect(scene.get(GROUP)?.pose).toEqual({ x: 0, y: 0, width: 120, height: 80 });
  expect(scene.historyEntries()).toHaveLength(before);
});

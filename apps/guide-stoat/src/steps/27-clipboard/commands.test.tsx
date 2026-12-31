import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  WeaselProvider, createScene, encodeSceneDocument, pageRunOf, pagesOf, useEnteredGroup, type RectPose,
} from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useCommands } from './commands';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

// Open's file picker can't be driven from a test: it gets the next queued file, or none.
const disk = vi.hoisted(() => ({ picks: [] as unknown[] }));
vi.mock('@weasel-js/storage', async (real) => ({
  ...await real<typeof import('@weasel-js/storage')>(),
  pickFile: () => Promise.resolve(disk.picks.shift() ?? null),
}));
afterEach(() => { disk.picks = []; });

type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer, RectPose>>;

/** Stoat's commands over a new document, with no canvas mounted: the copy steps 27, 28, 30, and 31 share. */
function commands() {
  const scene = createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
  const report = vi.fn();
  const { result } = renderHook(() => {
    useCommands({ scene, canvas: null, pages: [], group: ID.group, report, clearGuides: () => {} });
    return useActionsRegistry();
  }, { wrapper: WeaselProvider });
  const run = (id: string) => act(async () => { result.current!.trigger(dynamicActionId(id)); });
  const enabled = (id: string) => result.current!.list().find((action) => action.id === id)?.enabled?.({});
  return { scene, run, enabled, report };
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

it('refuses Add page while the page run is locked', async () => {
  const { scene, run, enabled } = commands();
  act(() => scene.setLocked(pageRunOf(scene)!, true));
  const before = scene.getVersion();
  expect(enabled('stoat.addPage')).toBe('The pages are locked');
  await run('stoat.addPage');
  expect(scene.getVersion()).toBe(before);
});

// A page is structure, which a layer's lock does not hold, so neither a locked page nor the locked layer the run is on
// refuses another page.
it.each<[string, (scene: StoatScene) => void]>([
  ['one page', (scene) => scene.setLocked(ID.page1, true)],
  ['the boxes layer', (scene) => scene.setLayerLocked('boxes', true)],
])('adds a page as one entry while %s is locked', async (_, lock) => {
  const { scene, run, enabled } = commands();
  act(() => lock(scene));
  const before = scene.historyEntries().length;
  expect(enabled('stoat.addPage')).toBe(true);
  await run('stoat.addPage');
  expect(pagesOf(scene)?.pages).toHaveLength(3);
  expect(scene.historyEntries()).toHaveLength(before + 1);
});

it.each([
  ['opens a document at its outer scope with nothing selected', 'read', null, []],
  ['leaves the entered group and the selection alone when an Open fails', 'fail', ID.group, [ID.work]],
] as const)('%s', async (_name, how, wantEntered, wantSelected) => {
  const { scene, run, report } = commands();
  const entered = useEnteredGroup(scene);
  act(() => entered.enter(ID.group));
  scene.setSelection([ID.work]);
  const file = how === 'read'
    ? { name: 'saved.json', text: async () => JSON.stringify(encodeSceneDocument(createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE))) }
    : { name: 'saved.json', text: async () => { throw new Error('unreadable'); } };
  disk.picks.push(file);
  await run('stoat.open');
  await waitFor(() => expect(report).toHaveBeenCalled());
  expect(entered.get()).toBe(wantEntered);
  expect(scene.getSelection()).toEqual(wantSelected);
});

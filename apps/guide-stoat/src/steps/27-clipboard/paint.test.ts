import { expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';
import { paintAction } from './paint';

const PAINT = '#123456';
const sceneOf = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

/** Paint's deps over `ids`, with its color. */
const depsOf = (scene: StoatScene, ids: readonly NodeId[]) => ({
  scene, operands: { get: () => ids, set: () => {} }, 'stoat.color': PAINT,
}) as unknown as ActionDeps;

/** Runs Paint over `ids`, and answers what it was enabled as and which of them it filled. */
function paint(scene: StoatScene, ids: readonly NodeId[]) {
  const enabled = paintAction.enabled!(depsOf(scene, ids));
  const invoker = paintAction.invoker;
  if (invoker?.timing === 'immediate') invoker.run(depsOf(scene, ids));
  const filled = ids.filter((id) => {
    const data = scene.get(id)?.data;
    return data?.role === 'box' && isSolidPaint(data.fill.paint) && data.fill.paint.color === PAINT;
  });
  return { enabled, filled };
}

it.each([
  ['the box', (scene: StoatScene) => scene.setLocked(ID.start, true)],
  ['its layer', (scene: StoatScene) => scene.setLayerLocked('boxes', true)],
])('refuses, and writes nothing, when every box it would fill is locked by %s', (_by, lock) => {
  const scene = sceneOf();
  lock(scene);
  const entries = scene.historyEntries().length;
  const { enabled, filled } = paint(scene, [ID.start]);
  expect(enabled).not.toBe(true);
  expect(filled).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(entries);
});

it('fills the unlocked boxes and leaves out a box in a locked group, as one entry', () => {
  const scene = sceneOf();
  scene.setLocked(ID.group, true);
  const entries = scene.historyEntries().length;
  const { enabled, filled } = paint(scene, [ID.start, ID.work]);
  expect(enabled).toBe(true);
  expect(filled).toEqual([ID.start]);
  expect(scene.historyEntries()).toHaveLength(entries + 1);
});

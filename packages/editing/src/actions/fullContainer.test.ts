/** A container with a capacity, asked about nodes that are not in the scene yet: every edit that would add one too
 *  many is refused with its reason. */
import { afterEach, describe, expect, it } from 'vitest';
import {
  createActionDeps, subscribeRefusals, type Action, type InvocationCtx, type Refusal, type NodeId,
} from '@weasel-js/routing';
import type { DepRegistry } from '@weasel-js/routing/react';
import { defaultCommitAdapter, insertSite, sceneToAdapter, type CanDropIntoDep } from '@weasel-js/core';
import { createScene, type InsertDep, type RectPose } from '@weasel-js/core/engine';
import { materializePaste } from '../clipboard/materializePaste';
import { cloneAction } from './clone/action';
import { duplicateAction, duplicateSelection } from './edit/duplicate';
import { insertAction } from './insert/action';
import { placeAction } from './insert/placeAction';
import { transformAgainAction } from './transformAgain/action';

const FULL = 'The box is full';
const box = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });

function rig(capacity: number) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
  const kid = scene.add({ kind: 'mark', layer: 'main', parent: group, pose: box(0), data: { role: 'kid' } });
  scene.history.clear();
  const told: unknown[] = [];
  const canDropInto: CanDropIntoDep = (parent, ids, leaving = [], arriving = []) => {
    told.push(...arriving);
    const held = scene.childrenOf(parent as NodeId).length - leaving.length;
    return parent !== group || held + ids.length + arriving.length <= capacity || { refuse: FULL };
  };
  let selected: readonly string[] = [kid];
  const operands = { get: () => selected, set: (ids: readonly string[]) => { selected = ids; } };
  // The kit's dep lands a node where `insertSite` says, and nowhere when that is refused.
  const insert: InsertDep = {
    commit: (bounds) => {
      const site = insertSite(scene as never, { into: group, canDropInto });
      if (site.refused) return null;
      return scene.add({ kind: 'mark', layer: 'main', parent: site.parent, pose: site.local({ ...bounds }) as RectPose, data: {} });
    },
  };
  const sources: Record<string, unknown> = { scene, operands, canDropInto, insert, insertInto: { get: () => group } };
  const registry = { get: (name: string) => sources[name], register: () => () => {} } as unknown as DepRegistry;
  /** What the dispatcher hands `action`: only the deps it declares. */
  const depsOf = (action: Action) => createActionDeps(action, registry);
  const at = (action: Action, x: number, y: number) => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: depsOf(action), drag: { delta: { x: x - 5, y: y - 5 }, points: [] },
  }) as unknown as InvocationCtx;
  return { scene, group, kid, canDropInto, depsOf, at, told, kids: () => scene.childrenOf(group).length, size: () => [...scene.renderOrderNodes()].length };
}

const drag = (action: Action, r: ReturnType<typeof rig>, params?: object) => {
  if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = action.invoker.start(r.at(action, 5, 5), params ? { params } : undefined);
  handle.onMove!(r.at(action, 45, 45));
  const drawn = [handle.overlay?.() ?? []].flat() as { kind: string; text?: string }[];
  handle.onEnd!(r.at(action, 45, 45), 'commit');
  return drawn.filter((o) => o.kind === 'reason').map((o) => o.text);
};

const heard: Refusal[] = [];
subscribeRefusals((r) => heard.push(r));
afterEach(() => { heard.length = 0; });

function paste(r: ReturnType<typeof rig>) {
  const adapter = sceneToAdapter(r.scene, { pasteInto: () => r.group, canDropInto: () => r.canDropInto });
  const made = materializePaste(adapter as never, adapter.snapshotSelection([r.kid]), { currentSelection: [] })!;
  if (made.ops.length > 0) r.scene.applyBatch(made.ops, 'Paste', defaultCommitAdapter(r.scene as never));
  return made.refusal;
}

describe('a full container', () => {
  it('disables Duplicate and Transform Again with its reason, and copies nothing', () => {
    const r = rig(1);
    expect(duplicateAction.enabled!(r.depsOf(duplicateAction))).toBe(FULL);
    expect(transformAgainAction.enabled!(r.depsOf(transformAgainAction))).toBe(FULL);
    expect(duplicateSelection(r.depsOf(duplicateAction), 5, 5)).toBeNull();
    expect(r.size()).toBe(2);
    expect(r.told).toContainEqual(expect.objectContaining({ kind: 'mark', data: { role: 'kid' } }));
  });

  it('refuses a clone dragged off a child of it, drawing the reason', () => {
    const r = rig(1);
    expect(drag(cloneAction, r)).toEqual([FULL]);
    expect(r.size()).toBe(2);
  });

  it('refuses a paste into it, rather than landing it outside', () => {
    const r = rig(1);
    expect(paste(r)).toEqual({ container: r.group, reason: FULL });
    expect(r.size()).toBe(2);
  });

  it('refuses an insert drawn into it, drawing the reason', () => {
    const r = rig(1);
    expect(drag(insertAction, r, { kind: 'rect' })).toEqual([FULL]);
    expect(r.size()).toBe(2);
  });

  it('refuses a click that places a node in it, and reports the reason', () => {
    const r = rig(1);
    if (placeAction.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    placeAction.invoker.run(r.depsOf(placeAction), { kind: 'rect', size: { width: 10, height: 10 }, world: { x: 5, y: 5 } } as never);
    expect(r.size()).toBe(2);
    expect(heard).toEqual([{ action: { id: 'place', label: 'Place' }, reason: FULL }]);
  });
});

describe('a container with room', () => {
  it('takes each of them', () => {
    const r = rig(10);
    expect(duplicateAction.enabled!(r.depsOf(duplicateAction))).toBe(true);
    expect(duplicateSelection(r.depsOf(duplicateAction), 5, 5)).toHaveLength(1);
    expect(r.kids()).toBe(2);
    expect(drag(cloneAction, r)).toEqual([]);
    expect(r.kids()).toBe(3);
    expect(paste(r)).toBeNull();
    expect(r.kids()).toBe(4);
    expect(drag(insertAction, r, { kind: 'rect' })).toEqual([]);
    expect(r.kids()).toBe(5);
    expect(heard).toEqual([]);
  });
});

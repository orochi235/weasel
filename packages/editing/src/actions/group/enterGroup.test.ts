import { describe, expect, it } from 'vitest';
import { asNodeId, booleanGroupFields, createEnteredGroup, createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { createEnterGroupAction, createLeaveGroupAction } from './enterGroup';

describe('group.enter', () => {
  it('enters a boolean group on a double-click on it', () => {
    const scene = createScene<{ shape?: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 0, y: 0, width: 100, height: 100 }, data: { shape: 'rect' } });
    const entered = createEnteredGroup(scene);
    const action = createEnterGroupAction({
      pickHit: () => group,
      tree: { getParent: (id) => scene.get(asNodeId(id))?.parent ?? null, getNode: (id) => scene.get(asNodeId(id)) },
    });
    const run = action.invoker as { run: (deps: unknown, params: unknown) => void };
    run.run({ enteredGroup: entered }, { world: { x: 25, y: 25 } });
    expect(entered.get()).toBe(group);
  });

  it('enters the group its press picked when the release drifts off it', () => {
    const scene = createScene<{ shape?: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ ...booleanGroupFields<RectPose>(), layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 0, y: 0, width: 100, height: 100 }, data: { shape: 'rect' } });
    const entered = createEnteredGroup(scene);
    const action = createEnterGroupAction({
      pickHit: (p) => (p.x <= 100 ? group : null),
      tree: { getParent: (id) => scene.get(asNodeId(id))?.parent ?? null, getNode: (id) => scene.get(asNodeId(id)) },
    });
    const deps = { enteredGroup: entered } as unknown as ActionDeps;
    const release = { x: 101, y: 50 };
    const run = action.invoker as { run: (deps: unknown, params: unknown) => void };
    run.run(deps, { world: release, press: { x: 99, y: 50 } });
    expect(entered.get()).toBe(group);
  });
});

describe('group.leave on a press', () => {
  // The group's box as each view draws it: a parallax plane sits elsewhere under the side view's camera.
  const boxOf = (_id: string, viewId?: string | null) =>
    (viewId === 'side' ? { x: 200, y: 0, width: 50, height: 50 } : { x: 0, y: 0, width: 50, height: 50 });
  const setup = () => {
    const scene = createScene<{ shape?: string }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: {} });
    const entered = createEnteredGroup(scene);
    entered.enter(group);
    const action = createLeaveGroupAction({ boxOf });
    const deps = { enteredGroup: entered, editAnchors: { editingId: null } } as unknown as ActionDeps;
    const run = (params: unknown) => (action.invoker as { run: (d: unknown, p: unknown) => void }).run(deps, params);
    const enabled = (at: { x: number; y: number }, viewId?: string | null) => action.enabled?.(deps, at, undefined, undefined, viewId) === true;
    return { entered, group, run, enabled };
  };

  it('measures the box in the view the press landed in', () => {
    const { entered, group, run, enabled } = setup();
    // Inside the side view's box, outside the surface's: stays.
    expect(enabled({ x: 210, y: 10 }, 'side')).toBe(false);
    run({ world: { x: 210, y: 10 }, viewId: 'side' });
    expect(entered.get()).toBe(group);
    // Inside the surface's box, outside the side view's: leaves.
    expect(enabled({ x: 10, y: 10 }, 'side')).toBe(true);
    run({ world: { x: 10, y: 10 }, viewId: 'side' });
    expect(entered.get()).toBeNull();
  });

  it('measures under the surface where no view was routed', () => {
    const { entered, group, run, enabled } = setup();
    expect(enabled({ x: 10, y: 10 })).toBe(false);
    run({ world: { x: 10, y: 10 } });
    expect(entered.get()).toBe(group);
    expect(enabled({ x: 210, y: 10 })).toBe(true);
  });
});

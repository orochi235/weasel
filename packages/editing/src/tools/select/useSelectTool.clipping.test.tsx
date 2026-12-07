/**
 * Coverage for `useSelectTool`'s clip-aware default `pickEvery`.
 *
 * The default `pickEvery` walks the scene hierarchy and excludes nodes whose
 * world position does not fall within an ancestor container's clip. These
 * tests press at a world point through `select.pick` — the action the tool's
 * `pointerDown` binding routes to — and assert what ends up selected.
 *
 * They press the action directly because a jsdom canvas has no layout: in a
 * real pointer sequence `clientToWorld` never runs and every press lands at
 * world (0,0).
 */
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { sceneToAdapter, useScene } from '@weasel-js/core';
import type { UseSceneOptions } from '@weasel-js/core/engine';
import { asNodeId } from '@weasel-js/core/engine';
import { useSelectTool } from './useSelectTool';
import { polygonFromPoints, rectPath } from '@weasel-js/geom';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { useSelection } from '../../selection/useSelection';

interface Item { label: string }
type Pose = { x: number; y: number; width: number; height: number };

/** Mounts the select tool over a scene and returns a `press(x, y)` that fires
 *  `select.pick` the way the dispatcher's eager pointerdown does. No
 *  `pickEvery` override — the default clip-aware walk is what's under test. */
function harness(initial: UseSceneOptions<Item, 'default', Pose>['initial']) {
  const { result } = renderHook(() => {
    const scene = useScene<Item, 'default', Pose>({
      systemLayers: [{ id: 'default' }],
      initial,
    });
    const sel = useSelection({ mode: 'single' });
    const adapter = sceneToAdapter(scene, { selection: sel });
    return { tool: useSelectTool(adapter as never, {}), sel };
  });

  return {
    press(x: number, y: number) {
      const tool = result.current.tool as { actions?: readonly Action[] };
      const invoker = tool.actions?.find((a) => a.id === 'select.pick')?.invoker;
      if (invoker?.timing !== 'immediate') throw new Error('select.pick missing');
      act(() => {
        invoker.run({ selection: result.current.sel } as unknown as ActionDeps, {
          world: { x, y },
          mods: { alt: false, ctrl: false, meta: false, shift: false },
        });
      });
    },
    selection: () => result.current.sel.current,
  };
}

describe('useSelectTool default pickEvery — clip-aware', () => {
  it('does not pick a leaf whose AABB is outside an ancestor container clip', () => {
    // The press point is inside the leaf's AABB but outside the container's
    // clip. A flat AABB scan would select the leaf; the clip-aware walk
    // rejects it.
    const h = harness([
      {
        id: asNodeId('bed'),
        kind: 'group',
        layer: 'default',
        pose: { x: -10, y: -10, width: 100, height: 100 },
        data: { label: 'bed' },
        clipFromPose: () => rectPath(50, 50, 50, 50),
      },
      {
        id: asNodeId('corner'),
        parent: asNodeId('bed'),
        kind: 'mark',
        layer: 'default',
        pose: { x: -5, y: -5, width: 20, height: 20 },
        data: { label: 'corner' },
      },
    ]);
    h.press(0, 0);
    expect(h.selection()).toEqual([]);
  });

  it("picks a leaf whose AABB is inside an ancestor group's clip, as that group", () => {
    // Paired with the case above. The clip is deliberately smaller than the
    // container's AABB, so passing documents clip-pass rather than
    // pure-AABB-pass. `topmostOf` drops the ancestor, leaving the leaf,
    // and the press then selects the leaf's group.
    const h = harness([
      {
        id: asNodeId('bed'),
        kind: 'group',
        layer: 'default',
        pose: { x: -50, y: -50, width: 100, height: 100 },
        data: { label: 'bed' },
        clipFromPose: () => rectPath(-20, -20, 40, 40),
      },
      {
        id: asNodeId('inner'),
        parent: asNodeId('bed'),
        kind: 'mark',
        layer: 'default',
        pose: { x: -5, y: -5, width: 10, height: 10 },
        data: { label: 'inner' },
      },
    ]);
    h.press(0, 0);
    expect(h.selection()).toEqual([asNodeId('bed')]);
  });

  it('container with a clip is selectable when the press is inside the clip', () => {
    const h = harness([
      {
        id: asNodeId('bed'),
        kind: 'group',
        layer: 'default',
        pose: { x: 0, y: 0, width: 100, height: 100 },
        data: { label: 'bed' },
        clipFromPose: (pose: Pose) => rectPath(pose.x, pose.y, pose.width, pose.height),
      },
    ]);
    h.press(50, 50);
    expect(h.selection()).toContain(asNodeId('bed'));
  });

  it('container with a clip is NOT selectable when the press is outside its clip', () => {
    // Inside the AABB, outside the clip.
    const h = harness([
      {
        id: asNodeId('bed'),
        kind: 'group',
        layer: 'default',
        pose: { x: 0, y: 0, width: 100, height: 100 },
        data: { label: 'bed' },
        clipFromPose: () => rectPath(25, 25, 50, 50),
      },
    ]);
    h.press(5, 5);
    expect(h.selection()).toEqual([]);
  });

  it('plain scene without clips is unaffected (regression guard)', () => {
    const h = harness([
      {
        id: asNodeId('A'),
        kind: 'mark',
        layer: 'default',
        pose: { x: 0, y: 0, width: 50, height: 50 },
        data: { label: 'A' },
      },
      {
        id: asNodeId('B'),
        kind: 'mark',
        layer: 'default',
        pose: { x: 60, y: 60, width: 50, height: 50 },
        data: { label: 'B' },
      },
    ]);
    h.press(25, 25);
    expect(h.selection()).toContain(asNodeId('A'));
    expect(h.selection()).not.toContain(asNodeId('B'));
  });
});

describe('useSelectTool default range — clip-aware', () => {
  it('leaves out a sibling its group clips away whole, though its center is in the range', () => {
    // An L of a clip: the top strip and the right column. `hidden` sits in the notch between them.
    const clip = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 80, y: 100 }, { x: 80, y: 20 }, { x: 0, y: 20 }]);
    const leaf = (id: string, x: number, y: number) => ({
      id: asNodeId(id), parent: asNodeId('g'), kind: 'mark' as const, layer: 'default' as const,
      pose: { x, y, width: 10, height: 10 }, data: { label: id },
    });
    const { result } = renderHook(() => {
      const scene = useScene<Item, 'default', Pose>({
        systemLayers: [{ id: 'default' }],
        initial: [
          { id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { label: 'g' }, clipFromPose: () => clip },
          leaf('a', 0, 0), leaf('hidden', 30, 50), leaf('b', 85, 85),
        ],
      });
      const sel = useSelection({ mode: 'multiple' });
      return { tool: useSelectTool(sceneToAdapter(scene, { selection: sel }) as never, {}), sel };
    });
    const invoker = (result.current.tool as { actions?: readonly Action[] }).actions?.find((a) => a.id === 'select.pick')?.invoker;
    if (invoker?.timing !== 'immediate') throw new Error('select.pick missing');
    const press = (x: number, y: number, shift: boolean) => act(() => {
      invoker.run({ selection: result.current.sel, enteredGroup: { get: () => 'g' } } as unknown as ActionDeps, {
        world: { x, y }, mods: { alt: false, ctrl: false, meta: false, shift },
      });
    });
    press(5, 5, false);
    press(90, 90, true);
    expect([...result.current.sel.current].sort()).toEqual(['a', 'b']);
  });
});

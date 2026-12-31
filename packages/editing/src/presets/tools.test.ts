import { describe, expect, it } from 'vitest';
import { asNodeId, createScene, createEnteredGroup, type RectPose } from '@weasel-js/core';
import { toolGaps } from '@weasel-js/routing';
import type { ActionDeps } from '@weasel-js/routing';
import { selectToolsOfferedPreset } from './tools';

type BuildCtx = Parameters<NonNullable<typeof selectToolsOfferedPreset.build>>[0];

describe('selectToolsOfferedPreset', () => {
  it('brings group.leave with the select tool, so a press outside a group entered from elsewhere leaves it', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: {} });
    const boxes: (string | null | undefined)[] = [];
    const ctx = {
      adapter: () => ({ getParent: (id: string) => scene.get(asNodeId(id))?.parent ?? null, getNode: (id: string) => scene.get(asNodeId(id)) }),
      pick: {
        everyIn: () => [], between: () => [],
        boundsOf: (_id: string, viewId?: string | null) => { boxes.push(viewId); return { x: 0, y: 0, width: 50, height: 50 }; },
      },
      selectTool: () => ({}),
      toolOptions: {},
    } as unknown as BuildCtx;
    const tool = selectToolsOfferedPreset.build!(ctx).tools!.select!;
    // Nothing but the tool's own actions and the preset's `toolActions` is registered: the select preset's group
    // entry is not installed.
    const offered = new Set((selectToolsOfferedPreset.toolActions ?? []).map((a) => a.id));
    expect(toolGaps(tool, (id) => offered.has(id))).toEqual([]);

    const leave = tool.actions!.find((a) => a.id === 'group.leave')!;
    const entered = createEnteredGroup(scene);
    entered.enter(group);
    const deps = { enteredGroup: entered, editAnchors: { editingId: null } } as unknown as ActionDeps;
    expect(leave.enabled?.(deps, { x: 10, y: 10 }, undefined, undefined, 'side')).not.toBe(true);
    expect(leave.enabled?.(deps, { x: 80, y: 10 }, undefined, undefined, 'side')).toBe(true);
    expect(boxes).toEqual(['side', 'side']);
    if (leave.invoker?.timing !== 'immediate') throw new Error('not immediate');
    leave.invoker.run(deps, { world: { x: 80, y: 10 } });
    expect(entered.get()).toBeNull();
  });
});

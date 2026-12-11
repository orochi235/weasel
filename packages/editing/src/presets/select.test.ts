import { describe, expect, it, vi } from 'vitest';
import type { ActionDeps } from '@weasel-js/routing';
import { selectPreset } from './select';

type BuildCtx = Parameters<NonNullable<typeof selectPreset.build>>[0];

describe('selectPreset group entry', () => {
  it('enters the group the select tool’s own pickBest picks, not the default best hit', () => {
    const parents: Record<string, string | null> = { a: 'gA', b: 'gB', gA: null, gB: null };
    const nodes: Record<string, { kind: string }> = { a: { kind: 'rect' }, b: { kind: 'rect' }, gA: { kind: 'group' }, gB: { kind: 'group' } };
    const pickBest = vi.fn(() => 'b');
    const ctx = {
      adapter: () => ({ getParent: (id: string) => parents[id] ?? null, getNode: (id: string) => nodes[id] }),
      pick: { bestIn: () => 'a', boundsOf: () => null },
      selection: () => ({ get: () => ['gB'] }),
      selectTool: () => ({ pickBest }),
    } as unknown as BuildCtx;
    const contribution = selectPreset.build!(ctx).contributions![0]!;
    const enter = contribution.actions!.find((a) => a.id === 'group.enter')!;
    const entered = { get: () => null, enter: vi.fn() };
    if (enter.invoker?.timing !== 'immediate') throw new Error('not immediate');
    enter.invoker.run({ enteredGroup: entered } as unknown as ActionDeps, { world: { x: 1, y: 1 } });
    expect(entered.enter).toHaveBeenCalledWith('gB');
    expect(pickBest).toHaveBeenCalledWith({ x: 1, y: 1 }, false, ['gB']);
  });
});

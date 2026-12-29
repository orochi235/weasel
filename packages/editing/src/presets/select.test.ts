import { describe, expect, it, vi } from 'vitest';
import type { Action, ActionDeps, WorldPoint } from '@weasel-js/routing';
import { createSelectionStore } from '@weasel-js/select';
import type { NodeId } from '@weasel-js/core';
import { createSelection } from '../selection/useSelection';
import { selectPreset } from './select';
import { selectToolsOfferedPreset } from './tools';

type BuildCtx = Parameters<NonNullable<typeof selectPreset.build>>[0];
const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

// Two groups, each over one rect: a press at any point hits both rects, and the picker chooses.
const parents: Record<string, string | null> = { a: 'gA', b: 'gB', gA: null, gB: null };
const nodes: Record<string, { kind: string }> = { a: { kind: 'rect' }, b: { kind: 'rect' }, gA: { kind: 'group' }, gB: { kind: 'group' } };
const tree = { getParent: (id: string) => parents[id] ?? null, getNode: (id: string) => nodes[id], getChildren: () => [] };

let presses = 0;

function harness(selectTool: Record<string, unknown>, bestIn: (world: WorldPoint) => string | null = () => 'a') {
  const selection = createSelection(createSelectionStore<NodeId>([]), () => ({ mode: 'multiple' }));
  const ctx = {
    adapter: () => tree,
    pick: { bestIn: vi.fn(bestIn), everyIn: () => ['a', 'b'], between: () => [], boundsOf: () => null },
    selection: () => selection,
    selectTool: () => selectTool,
    toolOptions: {},
  } as unknown as BuildCtx;
  const enter = selectPreset.build!(ctx).contributions![0]!.actions!.find((a) => a.id === 'group.enter')!;
  const tool = selectToolsOfferedPreset.build!(ctx).tools!.select!;
  const pick = (tool.actions as readonly Action[]).find((a) => a.id === 'select.pick')!;
  const entered = { id: null as string | null, get() { return this.id; }, enter: vi.fn(function (this: { id: string | null }, id: string) { this.id = id; }) };
  const deps = { enteredGroup: entered, selection } as unknown as ActionDeps;
  const run = (action: Action, params: Record<string, unknown>) => {
    if (action.invoker?.timing !== 'immediate') throw new Error('not immediate');
    action.invoker.run(deps, params as never);
  };
  return {
    ctx, entered, selection,
    /** A press the select tool takes; answers its id, which a double-click completed by it carries. */
    press: (p: WorldPoint) => {
      const pressId = ++presses;
      run(pick, { world: p, mods: NO_MODS, pressId });
      return pressId;
    },
    /** A double-click completed by press `pressId`, or by one the select tool never took. */
    doubleClick: (p: WorldPoint, pressId = ++presses) => run(enter, { world: p, press: p, pressId }),
    canEnter: (p: WorldPoint, pressId = ++presses) => enter.enabled?.(deps, p, undefined, undefined, undefined, pressId) === true,
  };
}

describe('selectPreset group entry', () => {
  it('enters the group the press selected, though the picker would choose another over the new selection', () => {
    // Cycles on the selection: with gA selected it prefers b, as an alt-cycling picker would.
    const pickBest = vi.fn((_w: WorldPoint, _alt: boolean, sel: readonly string[]) => (sel.includes('gA') ? 'b' : 'a'));
    const h = harness({ pickBest });
    const at = { x: 1, y: 1 };
    const own = h.press(at);
    expect(h.selection.get()).toEqual(['gA']);
    expect(h.canEnter(at, own)).toBe(true);
    h.doubleClick(at, own);
    expect(h.entered.enter).toHaveBeenCalledWith('gA');
    expect(pickBest).toHaveBeenCalledTimes(1);
  });

  it('declines where the press hit nothing, whatever the canvas would pick there now', () => {
    const h = harness({ pickBest: () => null }, () => 'a');
    const at = { x: 1, y: 1 };
    const own = h.press(at);
    expect(h.canEnter(at, own)).toBe(false);
    h.doubleClick(at, own);
    expect(h.entered.enter).not.toHaveBeenCalled();
  });

  it('under a tools takeover, where the select tool never pressed, picks with the canvas and not selectTool.pickBest', () => {
    const pickBest = vi.fn(() => null);
    const h = harness({ pickBest }, () => 'b');
    h.doubleClick({ x: 5, y: 5 });
    expect(h.entered.enter).toHaveBeenCalledWith('gB');
    expect(pickBest).not.toHaveBeenCalled();
  });

  it('under a drawing tool, a double-click away from the last select press picks with the canvas', () => {
    const h = harness({ pickBest: () => 'a' }, () => 'b');
    h.press({ x: 1, y: 1 });
    h.doubleClick({ x: 9, y: 9 });
    expect(h.entered.enter).toHaveBeenCalledWith('gB');
    expect(h.ctx.pick.bestIn).toHaveBeenCalledWith({ x: 9, y: 9 });
  });

  it('keeps one canvas’s press from answering for another’s double-click', () => {
    const one = harness({ pickBest: () => 'a' }, () => 'b');
    const two = harness({}, () => 'b');
    const own = one.press({ x: 1, y: 1 });
    two.doubleClick({ x: 1, y: 1 }, own);
    expect(two.entered.enter).toHaveBeenCalledWith('gB');
  });
});

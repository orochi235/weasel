import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import type { InsertDep, InsertEnds } from '@weasel-js/core/engine';
import { insertAction } from './action';

function drag(from: { x: number; y: number }, to: { x: number; y: number }, alt = false, kind?: string): Omit<InsertEnds, 'replayLanding'> | undefined {
  let ends: Omit<InsertEnds, 'replayLanding'> | undefined;
  const dep: InsertDep = {
    commit(_bounds, _extras, e) {
      if (e) {
        const { replayLanding: _replay, ...rest } = e;
        ends = rest;
      }
      return 'n' as NodeId;
    },
  };
  const ctx = (world: { x: number; y: number }): InvocationCtx => ({
    world, screen: world, modifiers: { alt, ctrl: false, meta: false, shift: false }, deps: { insert: dep },
  });
  const invoker = insertAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = invoker.start(ctx(from), kind ? { params: { kind } } : undefined);
  handle.onMove!(ctx(to));
  handle.onEnd!(ctx(to), 'commit');
  return ends;
}

describe('insertAction hands the insert dep the drag ends', () => {
  it('from where the drag started to where it ended, whichever way it went', () => {
    expect(drag({ x: 60, y: 70 }, { x: 10, y: 20 })).toEqual({ start: { x: 60, y: 70 }, end: { x: 10, y: 20 }, site: { x: 60, y: 70 } });
  });

  it('saying so when the box grows from its center', () => {
    expect(drag({ x: 60, y: 70 }, { x: 10, y: 20 }, true))
      .toEqual({ start: { x: 60, y: 70 }, end: { x: 10, y: 20 }, fromCenter: true, site: { x: 60, y: 70 } });
  });

  it('from the center a line grows out of, as a box\'s', () => {
    expect(drag({ x: 60, y: 70 }, { x: 10, y: 20 }, true, 'line'))
      .toEqual({ start: { x: 60, y: 70 }, end: { x: 10, y: 20 }, fromCenter: true, site: { x: 60, y: 70 } });
  });
});

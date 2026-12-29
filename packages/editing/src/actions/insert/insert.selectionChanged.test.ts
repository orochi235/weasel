import { describe, expect, it } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import type { CommitSelection, InsertDep } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { insertAction } from './action';

/** A draw with `a` selected at press, and what its insert dep was handed. */
function draw() {
  let sel: string[] = ['a'];
  const operands = { get: () => sel, clear: () => { sel = []; }, set: (next: readonly string[]) => { sel = [...next]; } };
  const handed: (CommitSelection | undefined)[] = [];
  const insert: InsertDep = { commit: (_b, _e, _ends, select) => { handed.push(select); return 'n' as NodeId; } };
  const ctx = (x: number, y: number): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { insert, operands },
  } as unknown as InvocationCtx);
  if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const h = insertAction.invoker.start(ctx(0, 0), { params: { kind: 'polygon' } });
  h.onMove?.(ctx(20, 20));
  return { h, ctx, operands, handed, sel: () => sel };
}

describe('insert: a selection made during the draw', () => {
  it('stays when the draw is cancelled, which puts the old one back only over the press\'s clear', () => {
    const changed = draw();
    expect(changed.sel()).toEqual([]);
    changed.operands.set(['b']);
    changed.h.onEnd?.(changed.ctx(20, 20), 'cancel');
    expect(changed.sel()).toEqual(['b']);

    const untouched = draw();
    untouched.h.onEnd?.(untouched.ctx(20, 20), 'cancel');
    expect(untouched.sel()).toEqual(['a']);
  });

  it('replays the selection change from the original commit', () => {
    const cleared = draw();
    cleared.h.onEnd?.(cleared.ctx(20, 20), 'commit');
    cleared.operands.set(['a']);
    cleared.h.replay?.({ kind: 'polygon', sides: 7 });
    expect(cleared.handed).toEqual([
      { from: ['a'], selectNode: false },
      { from: ['a'], selectNode: false },
    ]);

    const kept = draw();
    kept.operands.set(['b']);
    kept.h.onEnd?.(kept.ctx(20, 20), 'commit');
    kept.operands.clear();
    kept.h.replay?.({ kind: 'polygon', sides: 7 });
    expect(kept.handed).toEqual([undefined, undefined]);
  });

  it('is not claimed by the commit, which hands its dep no clear to record', () => {
    const changed = draw();
    changed.operands.set(['b']);
    changed.h.onEnd?.(changed.ctx(20, 20), 'commit');
    expect(changed.handed).toEqual([undefined]);

    const untouched = draw();
    untouched.h.onEnd?.(untouched.ctx(20, 20), 'commit');
    expect(untouched.handed).toEqual([{ from: ['a'], selectNode: false }]);
  });
});

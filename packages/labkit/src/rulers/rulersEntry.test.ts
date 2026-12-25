import type { Action, InvocationCtx, OngoingHandle } from '@weasel-js/core';
import type { Rulers } from '@weasel-js/guides';
import { createEmitter } from '@weasel-js/registry';
import { describe, expect, it, vi } from 'vitest';
import { trialRulersEntry } from './rulersEntry';
import type { TrialGuidesShown } from './types';

/** A rulers contribution of one drag action, whose handle records what reaches it. */
function setup(part: 'top' | 'guide' | 'corner' = 'top') {
  const onMove = vi.fn();
  const onEnd = vi.fn();
  const action = {
    id: 'r.guide',
    label: 'Place Guide',
    invoker: {
      timing: 'ongoing',
      start: (): OngoingHandle => (part === 'corner' ? {} : { onMove, onEnd }),
    },
  } as unknown as Action;
  const rulers = { contribution: { id: 'r', actions: [action] } } as unknown as Rulers;
  let now: TrialGuidesShown = { rulers: true, guides: true, snap: false };
  const changes = createEmitter();
  const entry = trialRulersEntry(rulers, { now: () => now, subscribe: changes.subscribe });
  const show = (next: Partial<TrialGuidesShown>) => {
    now = { ...now, ...next };
    changes.emit();
  };
  const wrapped = entry.actions?.[0] as Action;
  if (wrapped.invoker.timing !== 'ongoing') throw new Error('not ongoing');
  const ctx = { drag: { affordance: { payload: { part } } } } as unknown as InvocationCtx;
  const handle = wrapped.invoker.start(ctx);
  return { handle, ctx, onMove, onEnd, show, changes };
}

describe('trialRulersEntry', () => {
  it('cancels a drag once when the rulers turn off, and ignores the rest of it', () => {
    const { handle, ctx, onMove, onEnd, show } = setup();
    handle.onMove?.(ctx);
    show({ rulers: false });
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(ctx, 'cancel');
    show({ rulers: true });
    show({ rulers: false });
    handle.onMove?.(ctx);
    handle.onEnd?.(ctx, 'commit');
    expect(onMove).toHaveBeenCalledOnce();
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('cancels a drag of a placed guide when the guides turn off, and not a new one', () => {
    const moving = setup('guide');
    moving.show({ guides: false });
    expect(moving.onEnd).toHaveBeenCalledExactlyOnceWith(moving.ctx, 'cancel');
    const placing = setup('top');
    placing.show({ guides: false });
    expect(placing.onEnd).not.toHaveBeenCalled();
  });

  it('stops listening once the drag ends', () => {
    const { handle, ctx, changes, onEnd } = setup();
    handle.onEnd?.(ctx, 'commit');
    expect(changes.size).toBe(0);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith(ctx, 'commit');
  });

  it('hands an empty handle on as it is', () => {
    const { handle, changes } = setup('corner');
    expect(handle).toEqual({});
    expect(changes.size).toBe(0);
  });
});

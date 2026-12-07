import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../actions/action';
import type { InvocationCtx, OngoingHandle } from '../actions/invoker';
import { createDispatcher } from './dispatcher';

function ongoing(id: string, start: (ctx: InvocationCtx) => OngoingHandle): Action {
  return { id, label: id, invoker: { timing: 'ongoing', start } };
}

function dispatcherFor(action: Action) {
  return createDispatcher({ getAction: (id) => (id === action.id ? action : undefined) });
}

describe('a UI-driven handle', () => {
  it('commits a prior handle of its action with the deps that handle began with', () => {
    const ended: unknown[] = [];
    const action = ongoing('scrub', () => ({ onEnd: (ctx) => { ended.push(ctx.deps); } }));
    const d = dispatcherFor(action);
    d.beginUiOngoing('scrub', { scope: 'first' });
    d.beginUiOngoing('scrub', { scope: 'second' });
    expect(ended).toEqual([{ scope: 'first' }]);
  });
});

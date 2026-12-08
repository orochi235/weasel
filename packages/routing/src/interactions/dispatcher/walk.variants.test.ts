import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../actions/action';
import { createDispatcher } from './dispatcher';
import { keyAEvent, makeCtx, makeRegistry } from './testing/dispatcherStubs';

/** `reorder` bound to `a` twice: in the `main` view as `front`, which its gate declines, and everywhere as `back`. */
function reorder(): { action: Action; run: ReturnType<typeof vi.fn> } {
  const run = vi.fn();
  const action: Action = {
    id: 'reorder',
    label: 'reorder',
    defaultBinding: [
      { spec: { kind: 'key', key: 'a' }, opts: { views: ['main'], params: { to: 'front' } } },
      { spec: { kind: 'key', key: 'a' }, opts: { params: { to: 'back' } } },
    ],
    enabled: (_deps, _world, _carried, params) => (params?.to === 'front' ? 'already in front' : true),
    invoker: { timing: 'immediate', run },
  };
  return { action, run };
}

describe('two bindings of one action with different params', () => {
  it('runs the second when the gate declines the first', () => {
    const { action, run } = reorder();
    const ctx = makeCtx({ actions: makeRegistry([action]), viewId: 'main' });
    expect(createDispatcher().handleInput(keyAEvent, ctx)).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
    expect(run.mock.calls[0][1]).toMatchObject({ to: 'back' });
  });

  it('predicts the second as the winner', () => {
    const { action } = reorder();
    const ctx = makeCtx({ actions: makeRegistry([action]), viewId: 'main' });
    const d = createDispatcher();
    expect(d.resolveOnly(keyAEvent, ctx)?.params).toEqual({ to: 'back' });
    expect(d.resolveAll(keyAEvent, ctx).map((c) => c.verdict.kind)).toEqual(['disabled', 'would-fire']);
  });

  it('still asks a second binding with the same params no more than once', () => {
    const { action } = reorder();
    const enabled = vi.fn(() => 'no' as const);
    action.enabled = enabled;
    action.defaultBinding = [{ spec: { kind: 'key', key: 'a' } }, { spec: { kind: 'key', key: 'a' } }];
    expect(createDispatcher().handleInput(keyAEvent, makeCtx({ actions: makeRegistry([action]) }))).toBe('unhandled');
    expect(enabled).toHaveBeenCalledOnce();
  });
});

describe('a binding the winner outranks', () => {
  it('has its params thunk left alone once the winner has fired', () => {
    let selected: { id: string } | null = { id: 'n1' };
    const run = vi.fn(() => { selected = null; });
    const action: Action = {
      id: 'clear',
      label: 'clear',
      defaultBinding: [
        { spec: { kind: 'key', key: 'a' } },
        { spec: { kind: 'key', key: 'a' }, opts: { params: () => {
          if (selected === null) throw new Error('nothing selected');
          return { id: selected.id };
        } } },
      ],
      invoker: { timing: 'immediate', run },
    };
    expect(createDispatcher().handleInput(keyAEvent, makeCtx({ actions: makeRegistry([action]) }))).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
  });
});

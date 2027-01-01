import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../../actions/action';
import type { InvocationCtx, ImmediateInvoker } from '../../actions/invoker';
import type { BindingOptions } from '../../actions/bindingOpts';
import { createDispatcher } from '../dispatcher';
import type { InputEvent } from './matcher';
import { keyAEvent, makeCtx, makeRegistry } from '../testing/dispatcherStubs';

const press = {
  kind: 'pointerdown', x: 0, y: 0, clientX: 0, clientY: 0, pointerId: 1,
  altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
} as unknown as InputEvent;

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

  it('walks the next binding when reading params throws', () => {
    const { action, run } = reorder();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      action.defaultBinding = [
        { spec: { kind: 'key', key: 'a' }, opts: { views: ['main'], params: () => { throw new Error('settings unavailable'); } } },
        { spec: { kind: 'key', key: 'a' }, opts: { params: { to: 'back' } } },
      ];
      const d = createDispatcher();
      const ctx = makeCtx({ actions: makeRegistry([action]), viewId: 'main' });
      expect(d.resolveOnly(keyAEvent, ctx)?.params).toEqual({ to: 'back' });
      expect(d.handleInput(keyAEvent, ctx)).toBe('handled');
      expect(run).toHaveBeenCalledOnce();
      expect(error).toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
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

describe('two bindings of one action whose params hold different sets', () => {
  it('asks the second when the gate declines the first', () => {
    const run = vi.fn();
    const action: Action = {
      id: 'remove',
      label: 'remove',
      defaultBinding: [
        { spec: { kind: 'key', key: 'a' }, opts: { params: { targets: new Set<string>() } } },
        { spec: { kind: 'key', key: 'a' }, opts: { params: { targets: new Set(['n1']) } } },
      ],
      enabled: (_deps, _world, _carried, params) =>
        ((params?.targets as Set<string> | undefined)?.size ? true : 'nothing to remove'),
      invoker: { timing: 'immediate', run },
    };
    expect(createDispatcher().handleInput(keyAEvent, makeCtx({ actions: makeRegistry([action]) }))).toBe('handled');
    expect(run).toHaveBeenCalledOnce();
  });
});

describe('two drag bindings of one action with the same params', () => {
  it.each([
    [{ behaviors: [] }, { behaviors: ['snap'] }],
    [{ id: 'first' }, { id: 'second' }],
  ] satisfies [BindingOptions, BindingOptions][])("tries distinct options after start declines", (first, second) => {
    const onEnd = vi.fn();
    const start = vi.fn((_ctx: InvocationCtx, opts?: BindingOptions) => (opts?.behaviors?.length || opts?.id === 'second' ? { onEnd } : {}));
    const enabled = vi.fn((_deps?: InvocationCtx['deps']) => true as const);
    const action: Action = {
      id: 'move',
      label: 'move',
      defaultBinding: [
        { spec: { kind: 'drag' }, opts: first },
        { spec: { kind: 'drag' }, opts: second },
        { spec: { kind: 'drag' }, opts: first },
      ],
      enabled,
      invoker: { timing: 'ongoing', start },
    };
    const d = createDispatcher();
    expect(d.handleInput(press, makeCtx({ actions: makeRegistry([action]) }))).toBe('handled');
    expect(start).toHaveBeenCalledTimes(2);
    expect(enabled).toHaveBeenCalledOnce();
    expect(start.mock.calls[1]![0].deps === enabled.mock.calls[0]![0]).toBe(true);
    expect(d.inFlight().size).toBe(1);
  });

  it('does not run a binding again whose options one already ran with', () => {
    const start = vi.fn(() => ({}));
    const action: Action = {
      id: 'move',
      label: 'move',
      defaultBinding: [{ spec: { kind: 'drag' } }, { spec: { kind: 'drag' } }],
      invoker: { timing: 'ongoing', start },
    };
    expect(createDispatcher().handleInput(press, makeCtx({ actions: makeRegistry([action]) }))).toBe('unhandled');
    expect(start).toHaveBeenCalledOnce();
  });
});

describe('two bindings of one immediate action with other roles', () => {
  const placing = (run: ImmediateInvoker['run'], spec: { kind: 'click' } | { kind: 'hover' }): Action => ({
    id: 'place', label: 'place',
    modifierRoles: { center: { label: 'From center', keys: ['alt'] } },
    defaultBinding: [
      { spec: { ...spec, mods: { shift: 'optional' } } },
      { spec: { ...spec, mods: { shift: 'optional' } }, opts: { roles: { center: ['shift'] } } },
    ],
    invoker: { timing: 'immediate', run },
  });
  const at = (kind: 'click' | 'hover'): InputEvent => ({ ...press, kind, shiftKey: true }) as InputEvent;
  const centered = (p: unknown): boolean | undefined => (p as { roles?: Record<string, boolean> }).roles?.center;

  it('runs the second when the first passes under its own', () => {
    const run = vi.fn<ImmediateInvoker['run']>((_deps, p) => (centered(p) ? undefined : 'pass'));
    const ctx = makeCtx({ actions: makeRegistry([placing(run, { kind: 'click' })]) });
    expect(createDispatcher().handleInput(at('click'), ctx)).toBe('handled');
    expect(run.mock.calls.map(([, p]) => centered(p))).toEqual([false, true]);
  });

  it('runs once for a hover, which goes on past what it ran', () => {
    const run = vi.fn<ImmediateInvoker['run']>();
    const ctx = makeCtx({ actions: makeRegistry([placing(run, { kind: 'hover' })]) });
    expect(createDispatcher().handleInput(at('hover'), ctx)).toBe('handled');
    expect(run.mock.calls.map(([, p]) => centered(p))).toEqual([false]);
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

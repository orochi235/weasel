import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { actionBindings } from './binding';
import { resolveParams, type BindingOptions, type InvocationCtx } from './invoker';
import type { Action } from './action';
import { invokedParams, tunedParams, tuneAction } from './tuning';
import { actionShortcuts } from './actionShortcuts';
import { pref } from '@weasel-js/prefs-schema';
import { ActionsProvider, useActionsRegistry } from './ActionsProvider';
import { dynamicActionId } from './actionIds';

const ctx = {} as InvocationCtx;

function immediate(run = vi.fn()): Action {
  return {
    id: 'flip', label: 'Flip',
    defaultBinding: [{ spec: { kind: 'key', key: 'h' }, opts: { params: { axis: 'x' } } }],
    invoker: { timing: 'immediate', run },
  };
}

describe('tuneAction', () => {
  it.each([true, false])('passes all tuning layers to an overriding gate, with an original gate: %s', (own) => {
    const action: Action = own ? { ...immediate(), enabled: () => 'not-applicable' } : immediate();
    const tuned = tuneAction(action, [
      { params: { axis: 'x' } },
      { enabled: (_deps, _at, _carried, params) => params?.axis === 'x' && params.size === 2 ? true : 'not-applicable' },
      { params: { size: 2 } },
    ]);
    expect(tuned.enabled?.({}, undefined, undefined, undefined)).toBe(true);
  });

  it('resolves eligibility params for an action that only previews', () => {
    const tuned = tuneAction({ id: 'preview', label: 'Preview', preview: () => {} }, [{ params: { viewId: 'minimap' } }]);
    expect(invokedParams({ ...tuned })).toEqual({ viewId: 'minimap' });
  });

  it("fills params in beneath what the invocation passes", () => {
    const run = vi.fn();
    const tuned = tuneAction(immediate(run), [{ params: { axis: 'y', pivot: 'pointer' } }]);
    if (tuned.invoker?.timing !== 'immediate') throw new Error('timing');
    tuned.invoker.run({}, { axis: 'x' });
    tuned.invoker.run({});
    expect(run.mock.calls.map((c) => c[1])).toEqual([
      { axis: 'x', pivot: 'pointer' },
      { axis: 'y', pivot: 'pointer' },
    ]);
  });

  it('reads a params thunk at each call, so a change between calls applies', () => {
    const run = vi.fn();
    let radius = 4;
    const tuned = tuneAction(immediate(run), [{ params: () => ({ radiusPx: radius }) }]);
    if (tuned.invoker?.timing !== 'immediate') throw new Error('timing');
    tuned.invoker.run({});
    radius = 9;
    tuned.invoker.run({});
    expect(run.mock.calls.map((c) => c[1].radiusPx)).toEqual([4, 9]);
  });

  it('lays its params under the params each update of a UI-driven edit hands onMove, as under the start', () => {
    const moves: unknown[] = [];
    const ongoing: Action = {
      id: 'fill', label: 'Fill',
      invoker: { timing: 'ongoing', start: () => ({ onMove: (m) => { moves.push(m.params); } }) },
    };
    const tuned = tuneAction(ongoing, [{ params: { alpha: 0.5 } }]);
    if (tuned.invoker?.timing !== 'ongoing') throw new Error('timing');
    const handle = tuned.invoker.start({ ...ctx, params: { color: '#f00' } }, { params: { color: '#f00' } });
    handle.onMove?.({ ...ctx, params: { color: '#0f0' } });
    handle.onMove?.(ctx);
    expect(moves).toEqual([{ alpha: 0.5, color: '#0f0' }, { alpha: 0.5 }]);
  });

  it("hands an ongoing action a thunk that stays live through the gesture", () => {
    let seen: BindingOptions | undefined;
    const ongoing: Action = {
      id: 'extend', label: 'Extend',
      invoker: { timing: 'ongoing', start: (_c, opts) => { seen = opts; return {}; } },
    };
    let mode = 'tangent';
    const tuned = tuneAction(ongoing, [{ params: () => ({ mode }) }]);
    if (tuned.invoker?.timing !== 'ongoing') throw new Error('timing');
    tuned.invoker.start(ctx, { params: { side: 'end' } });
    expect(resolveParams(seen?.params)).toEqual({ mode: 'tangent', side: 'end' });
    mode = 'curvature';
    expect(resolveParams(seen?.params)).toEqual({ mode: 'curvature', side: 'end' });
  });

  it('judges enabled and active with the params run is handed', () => {
    const action: Action = {
      ...immediate(),
      enabled: (_d, _at, _c, params) => (params?.axis === 'y' ? true : 'wrong axis'),
      active: (_d, params) => params?.pivot === 'pointer',
    };
    const tuned = tuneAction(action, [{ params: { axis: 'y', pivot: 'pointer' } }]);
    expect(tuned.enabled?.({}, undefined, undefined, undefined)).toBe(true);
    expect(tuned.enabled?.({}, undefined, undefined, { axis: 'x' })).toBe('wrong axis');
    expect(tuned.active?.({}, undefined)).toBe(true);
  });

  it('keeps a record a record when nothing involved is a thunk', () => {
    let seen: BindingOptions | undefined;
    const ongoing: Action = {
      id: 'paint', label: 'Paint',
      invoker: { timing: 'ongoing', start: (_c, opts) => { seen = opts; return {}; } },
    };
    const tuned = tuneAction(ongoing, [{ params: { a: 1 } }]);
    if (tuned.invoker?.timing !== 'ongoing') throw new Error('timing');
    tuned.invoker.start(ctx, { params: { b: 2 } });
    expect(seen?.params).toEqual({ a: 1, b: 2 });
  });

  it('adds bindings after the built-in ones, once however often it is applied', () => {
    const k = { spec: { kind: 'key' as const, key: 'k' }, opts: { params: { axis: 'y' } } };
    const tuning = { bindings: [k] };
    const once = tuneAction(immediate(), [tuning]);
    const twice = tuneAction(once, [tuning]);
    expect(actionBindings(twice).map((b) => [b.spec, b.opts?.params])).toEqual([
      [{ kind: 'key', key: 'h' }, { axis: 'x' }],
      [{ kind: 'key', key: 'k' }, { axis: 'y' }],
    ]);
  });

  it('gives an action with no bindings of its own the ones it adds', () => {
    const bare: Action = { id: 'cycle', label: 'Cycle', invoker: { timing: 'immediate', run: vi.fn() } };
    const tuned = tuneAction(bare, [{ bindings: [{ kind: 'key', key: 'k' }] }]);
    expect(actionBindings(tuned).map((b) => b.spec)).toEqual([{ kind: 'key', key: 'k' }]);
  });

  it('lays a later tuning reusing an earlier one\'s params object over the tuning between them', () => {
    const run = vi.fn();
    const enabled = vi.fn((..._args: unknown[]): true => true);
    const root = { axis: 'x' };
    const tuned = tuneAction({ ...immediate(run), enabled }, [{ params: root }, { params: { axis: 'y' } }, { params: root }]);
    if (tuned.invoker?.timing !== 'immediate') throw new Error('timing');
    tuned.invoker.run({}, undefined);
    expect(run.mock.calls[0]![1]).toEqual({ axis: 'x' });
    tuned.enabled!({}, undefined, undefined, undefined);
    expect(enabled.mock.calls[0]![3]).toEqual({ axis: 'x' });
  });

  it('runs an action with the params tunedParams resolves, a group a later tuning nulled staying replaced', () => {
    const run = vi.fn();
    const tunings = [{ params: { options: { color: 'red' } } }, { params: { options: null } }];
    const tuned = tuneAction(immediate(run), tunings);
    if (tuned.invoker?.timing !== 'immediate') throw new Error('timing');
    tuned.invoker.run({}, { options: { width: 3 } });
    expect(run.mock.calls[0]![1]).toEqual(tunedParams(tunings, { options: { width: 3 } }));
    expect(run.mock.calls[0]![1]).toEqual({ options: { width: 3 } });
  });

  it('returns a copy it already tuned unchanged', () => {
    const tuning = { params: { a: 1 } };
    const once = tuneAction(immediate(), [tuning]);
    expect(tuneAction(once, [tuning])).toBe(once);
  });
});

function wrap({ children }: { children: ReactNode }) {
  return <ActionsProvider>{children}</ActionsProvider>;
}

describe('ActionsRegistry.tune', () => {
  it('applies to the action in list() and trigger(), and its release undoes it', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const run = vi.fn();
    let release!: () => void;
    act(() => {
      reg.register(immediate(run));
      release = reg.tune('flip', { params: { pivot: 'union' }, bindings: [{ kind: 'key', key: 'k' }] });
    });
    expect(actionBindings(reg.list()[0]!)).toHaveLength(2);
    reg.trigger(dynamicActionId('flip'), { axis: 'y' });
    expect(run).toHaveBeenLastCalledWith(expect.anything(), { axis: 'y', pivot: 'union' });

    act(() => { release(); });
    expect(actionBindings(reg.list()[0]!)).toHaveLength(1);
    reg.trigger(dynamicActionId('flip'), { axis: 'y' });
    expect(run).toHaveBeenLastCalledWith(expect.anything(), { axis: 'y' });
  });

  it('applies to an action registered after the tuning, and over a replacement', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const first = vi.fn();
    const second = vi.fn();
    act(() => {
      reg.tune('flip', { params: { pivot: 'union' } });
      reg.register(immediate(first));
    });
    reg.trigger('flip');
    act(() => { reg.register(immediate(second)); });
    reg.trigger('flip');
    expect(first).toHaveBeenCalledWith(expect.anything(), { pivot: 'union' });
    expect(second).toHaveBeenCalledWith(expect.anything(), { pivot: 'union' });
  });

  it('notifies subscribers when a tuning comes and goes', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const listener = vi.fn();
    reg.subscribe(listener);
    let release!: () => void;
    act(() => { release = reg.tune('flip', { params: {} }); });
    act(() => { release(); release(); });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('answers the params an invocation would start with, as the tuned action receives them', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const run = vi.fn();
    act(() => {
      reg.register(immediate(run));
      reg.tune('flip', { params: { axis: 'y', pivot: 'union' } });
      reg.tune('flip', { params: () => ({ pivot: 'each' }) });
    });
    reg.trigger(dynamicActionId('flip'), { axis: 'x' });
    expect(reg.paramsOf('flip', { axis: 'x' })).toEqual(run.mock.calls[0][1]);
    expect(reg.paramsOf('flip')).toEqual({ axis: 'y', pivot: 'each' });
    expect(reg.paramsOf('untuned', { a: 1 })).toEqual({ a: 1 });
  });

  it('lays an `under` tuning beneath the others, whenever it was added', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const run = vi.fn();
    act(() => {
      reg.register(immediate(run));
      reg.tune('flip', { params: { axis: 'y' } });
      reg.tune('flip', { under: true, params: { axis: 'x', pivot: 'union' } });
    });
    reg.trigger('flip');
    expect(run.mock.calls[0][1]).toEqual({ axis: 'y', pivot: 'union' });
    expect(reg.paramsOf('flip')).toEqual({ axis: 'y', pivot: 'union' });
  });
});

describe('invokedParams', () => {
  it('names the params run receives under stacked tunings', () => {
    const run = vi.fn();
    const tuned = tuneAction(immediate(run), [{ params: { axis: 'y', pivot: 'center' } }, { params: () => ({ pivot: 'pointer' }) }]);
    if (tuned.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    tuned.invoker.run({}, { axis: 'x' });
    expect(run.mock.calls[0]![1]).toEqual(invokedParams(tuned, { axis: 'x' }));
    expect(invokedParams(tuned, { axis: 'x' })).toEqual({ axis: 'x', pivot: 'pointer' });
  });

  it('names them for a listed action whose params form makes it a last operation', () => {
    const { result } = renderHook(() => useActionsRegistry(), { wrapper: wrap });
    const reg = result.current!;
    const flip: Action = {
      ...immediate(),
      defaultBinding: [{ kind: 'key', key: 'v' }],
      params: pref.group('Flip', { axis: pref.enum('Axis', 'x', [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }]) }),
    };
    act(() => {
      reg.register(flip);
      reg.tune('flip', { params: { axis: 'y' } });
    });
    const listed = reg.list().find((a) => a.id === 'flip')!;
    expect(invokedParams(listed)).toEqual({ axis: 'y' });
    expect(actionShortcuts(listed, { axis: 'y' })).toHaveLength(1);
  });

  it('lays a group of params over another by its leaves', () => {
    expect(tunedParams([{ params: { fill: { color: 'blue', opacity: 0.5 }, by: 1 } }], { fill: { color: 'red' } }))
      .toEqual({ fill: { color: 'red', opacity: 0.5 }, by: 1 });
  });
});


it('merges cyclic branches without splitting their shared pointers', () => {
  type Link = { next?: Link; below?: number; above?: number };
  const lower: Link = { below: 1 };
  const upper: Link = { above: 2 };
  lower.next = lower;
  upper.next = upper;
  const values = tunedParams([{ params: { node: lower, alias: lower } }], { node: upper, alias: upper });
  const merged = values.node as Link;
  expect(merged).toMatchObject({ below: 1, above: 2 });
  expect(merged.next).toBe(merged);
  expect(values.alias).toBe(merged);
});

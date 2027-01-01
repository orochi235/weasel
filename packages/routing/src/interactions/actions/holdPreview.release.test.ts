/** A hold's release gates and runs what is live then, in the view its press was routed to. */
import { describe, expect, it, vi } from 'vitest';
import { held } from '@weasel-js/gestures';
import type { RuleCtx } from '../../eligibility';
import type { DepName } from '../../index';
import { createDispatcher, type DispatcherContext } from '../dispatcher/dispatcher';
import type { InputEvent } from '../dispatcher/routes/matcher';
import { ActionDisabledReason, type Action } from './action';
import { checkEnabled } from './actionEnabled';
import { dynamicActionId } from './actionIds';
import { ActionsNode } from './ActionsProvider';
import { createDepRegistry } from './depNode';
import { holdPreview, holdPreviewId } from './holdPreview';

const extra = 'extra' as DepName;

function rig(action: Action, opts: { viewId?: string; params?: Record<string, unknown>; shift?: boolean } = {}) {
  const deps = createDepRegistry();
  const node = new ActionsNode(null, true, () => deps);
  const dispatcher = createDispatcher();
  node.registry.setDispatcher(dispatcher);
  node.registry.register(action);
  node.registry.register({ ...holdPreview(action), defaultBinding: [{ spec: held(opts.shift ? 'Shift+u' : 'u'), opts: { params: opts.params ?? {} } }] });
  const target = { getRuleCtx: (): RuleCtx | undefined => ({}) as RuleCtx };
  const ctx: DispatcherContext = {
    actions: node.registry, depRegistry: deps, activeToolId: null, hotkeyStack: [], entriesById: new Map(), apple: false,
    getRuleCtx: () => target.getRuleCtx(), ...(opts.viewId ? { viewId: opts.viewId } : {}),
  };
  const send = (phase: 'down' | 'up') => dispatcher.handleInput({
    kind: 'keyHeld', phase, key: 'u', altKey: false, ctrlKey: false, metaKey: false, shiftKey: phase === 'down' && opts.shift === true,
  } as InputEvent, ctx);
  return {
    deps, registry: node.registry, target, press: () => send('down'), release: () => send('up'),
    key: () => dispatcher.handleInput({
      kind: 'key', key: 'k', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    } as InputEvent, ctx),
  };
}

const immediate = (run: (...args: unknown[]) => void, rest: Partial<Action> = {}): Action =>
  ({ id: 'a', label: 'A', ...rest, invoker: { timing: 'immediate', run: (deps, params) => { run(deps, params); } } }) as Action;

describe('holdPreview release', () => {
  it('runs nothing when the eligible rule refuses by the release', () => {
    let allowed = true;
    const run = vi.fn();
    const r = rig(immediate(run, { eligible: { when: () => allowed } }));
    r.press();
    allowed = false;
    r.release();
    expect(run).not.toHaveBeenCalled();
    allowed = true;
    r.press();
    r.release();
    expect(run).toHaveBeenCalledOnce();
  });

  it('runs a replacement with the deps the replacement requires', () => {
    const run = vi.fn();
    const r = rig(immediate(() => {}));
    r.deps.register(extra, () => 'dep' as never);
    r.press();
    r.registry.register(immediate((deps) => run((deps as Record<string, unknown>)[extra]), { requires: [extra] }));
    r.release();
    expect(run).toHaveBeenCalledWith('dep');
  });

  it('asks the rule context in force at the release', () => {
    const run = vi.fn();
    const r = rig(immediate(run, { eligible: { when: (ctx) => ctx.mode !== 'edit' } }));
    r.press();
    r.target.getRuleCtx = () => ({ mode: 'edit' }) as RuleCtx;
    r.release();
    expect(run).not.toHaveBeenCalled();
  });

  it('asks the rule about the view of the press', () => {
    const run = vi.fn();
    const r = rig(immediate(run, { eligible: { when: (ctx) => ctx.viewId === 'minimap' } }), { viewId: 'minimap' });
    r.press();
    r.release();
    expect(run).toHaveBeenCalledOnce();
  });

  it("previews with the params it runs with, the press's view under the binding's own", () => {
    const seen: unknown[] = [];
    const action = immediate((_deps, params) => seen.push(params), { preview: (_deps, params) => { seen.push(params); } });
    const r = rig(action, { viewId: 'minimap', params: { op: 'union' } });
    r.press();
    r.release();
    expect(seen).toEqual(Array.from({ length: 2 }, () => ({ viewId: 'minimap', op: 'union', mods: { alt: false, ctrl: false, meta: false, shift: false } })));
  });

  it('gates and runs a hold a UI control began in the view its params name, with live deps', () => {
    const run = vi.fn();
    const enabled = vi.fn((): true => true);
    const r = rig(immediate(() => {}));
    r.deps.register('ruleCtx', () => () => ({}) as RuleCtx);
    r.deps.register(extra, () => 'dep' as never);
    const control = r.registry.begin(dynamicActionId(holdPreviewId('a')), { viewId: 'minimap' })!;
    r.registry.register(immediate((deps) => run((deps as Record<string, unknown>)[extra]), {
      requires: [extra], enabled, eligible: { when: (ctx) => ctx.viewId === 'minimap' },
    }));
    control.end('commit');
    expect(enabled).toHaveBeenLastCalledWith(expect.anything(), undefined, undefined, { viewId: 'minimap' }, 'minimap');
    expect(run).toHaveBeenCalledWith('dep');
  });
});

it('calls an enabled method on its action through checks, triggers, and holds', () => {
  const run = vi.fn();
  const action = immediate(run, {
    enabled() { return this.id === 'a' ? true : ActionDisabledReason.NotApplicable; },
    defaultBinding: { kind: 'key', key: 'k' },
  });
  const r = rig(action);
  expect(checkEnabled(action).enabled).toBe(true);
  r.registry.trigger(dynamicActionId('a'));
  r.key();
  r.press();
  r.release();
  expect(run).toHaveBeenCalledTimes(3);
});

it('carries the modifiers from the press through a release without Shift', () => {
  const run = vi.fn();
  const preview = vi.fn();
  const r = rig(immediate(run, { preview }), { shift: true });
  r.press();
  r.release();
  const shifted = expect.objectContaining({ mods: { shift: true, alt: false, ctrl: false, meta: false } });
  expect(preview.mock.calls[0]?.[1]).toEqual(shifted);
  expect(run.mock.calls[0]?.[1]).toEqual(shifted);
  expect(run.mock.calls[0]?.[1]).not.toHaveProperty('world');
});

it.each(['none', 'binding', 'params'])('admits a UI hold at its tuned point and view with %s tuning on the hold', (kind) => {
  let x = 1;
  const run = vi.fn();
  const preview = vi.fn();
  const r = rig(immediate(run, {
    preview,
    eligible: { when: (ctx) => ctx.viewId === 'minimap' },
    enabled: (_deps, at) => at?.x === 1 ? true : ActionDisabledReason.NotApplicable,
  }));
  r.deps.register('ruleCtx', () => () => ({}) as RuleCtx);
  r.registry.tune(dynamicActionId('a'), { params: () => ({ world: { x, y: 0 }, viewId: 'minimap' }) });
  if (kind === 'binding') r.registry.tune(holdPreviewId('a'), { bindings: [{ kind: 'keyHeld', key: 'a' }] });
  if (kind === 'params') r.registry.tune(holdPreviewId('a'), { params: { op: 'union' } });
  const control = r.registry.begin(holdPreviewId('a'));
  expect(control).not.toBeNull();
  expect(preview.mock.calls[0]?.[1]).toEqual({
    world: { x: 1, y: 0 }, viewId: 'minimap', ...(kind === 'params' ? { op: 'union' } : {}),
  });
  x = 2;
  control!.end('commit');
  expect(run).not.toHaveBeenCalled();
});

it('uses the binding view for the release gate', () => {
  const run = vi.fn();
  const enabled = vi.fn<NonNullable<Action['enabled']>>((_deps, _point, _carried, _params, view) =>
    view === 'main' ? true : ActionDisabledReason.NotApplicable);
  const r = rig(immediate(run, { enabled }), { viewId: 'main', params: { viewId: 'minimap' } });
  r.press();
  r.release();
  expect(enabled.mock.lastCall?.[4]).toBe('minimap');
  expect(run).not.toHaveBeenCalled();
});

it('replaces a UI hold’s preview and commit params on update', () => {
  const run = vi.fn();
  const hide = vi.fn();
  const preview = vi.fn<NonNullable<Action['preview']>>(() => hide);
  const r = rig(immediate(run, { preview }));
  const control = r.registry.begin(holdPreviewId('a'), { op: 'union', old: true })!;
  control.update({ op: 'intersect' });
  expect(hide).toHaveBeenCalledOnce();
  expect(preview.mock.lastCall?.[1]).toEqual({ op: 'intersect' });
  control.end('commit');
  expect(hide).toHaveBeenCalledTimes(2);
  expect(run.mock.calls[0]?.[1]).toEqual({ op: 'intersect' });
});

it('checks the same tuned point that the release runs with', () => {
  const run = vi.fn();
  let point = 0;
  let gatePoint: unknown;
  const r = rig(immediate(run, {
    enabled: (_deps, at) => {
      gatePoint = at;
      return true;
    },
  }));
  r.registry.tune(dynamicActionId('a'), { params: () => ({ world: { x: ++point, y: 0 } }) });
  const control = r.registry.begin(holdPreviewId('a'))!;
  control.end('commit');
  expect(gatePoint).toEqual({ x: point, y: 0 });
  expect(run.mock.calls[0]?.[1]).toEqual({ world: gatePoint });
});

it.each(['required dep', 'rule context'] as const)('contains a throwing %s during registry admission', (source) => {
  const error = new Error('editor unavailable');
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  const run = vi.fn();
  const preview = vi.fn();
  const r = rig(immediate(run, { requires: [extra], preview }));
  r.deps.register(source === 'required dep' ? extra : 'ruleCtx', () => { throw error; });
  try {
    expect(r.registry.trigger('a')).toBe(false);
    r.registry.preview('a')();
    expect(r.registry.begin(holdPreviewId('a'))).toBeNull();
    expect(run).not.toHaveBeenCalled();
    expect(preview).not.toHaveBeenCalled();
    expect(report.mock.calls.map(([, thrown]) => thrown)).toEqual([error, error, error]);
  } finally {
    report.mockRestore();
  }
});

it('tries the next binding after a required dep throws', () => {
  const error = new Error('editor unavailable');
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  const run = vi.fn();
  const fallback = vi.fn();
  const defaultBinding = { kind: 'key', key: 'k' } as const;
  const r = rig(immediate(run, { requires: [extra], defaultBinding }));
  r.deps.register(extra, () => { throw error; });
  r.registry.register(immediate(fallback, { id: 'fallback', defaultBinding }));
  try {
    r.key();
    expect(run).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(expect.stringContaining('"a"'), error);
  } finally {
    report.mockRestore();
  }
});

it('keeps the hold’s own grouped tuning through the release of a UI hold, read afresh', () => {
  let size = 1;
  const run = vi.fn();
  const preview = vi.fn();
  const r = rig(immediate(run, { preview }));
  r.registry.tune(holdPreviewId('a'), { params: () => ({ brush: { size } }) });
  const control = r.registry.begin(holdPreviewId('a'), { brush: { op: 'union' } })!;
  expect(preview.mock.calls[0]?.[1]).toEqual({ brush: { size: 1, op: 'union' } });
  size = 2;
  control.end('commit');
  expect(run.mock.calls[0]?.[1]).toEqual({ brush: { size: 2, op: 'union' } });
});

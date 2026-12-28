/** A hold's release gates and runs what is live then, in the view its press was routed to. */
import { describe, expect, it, vi } from 'vitest';
import { held } from '@weasel-js/gestures';
import type { RuleCtx } from '../../eligibility';
import type { DepName } from '../../index';
import { createDispatcher, type DispatcherContext } from '../dispatcher/dispatcher';
import type { InputEvent } from '../dispatcher/matcher';
import { ActionDisabledReason, type Action } from './action';
import { checkEnabled } from './actionEnabled';
import { dynamicActionId } from './actionIds';
import { ActionsNode } from './ActionsProvider';
import { createDepRegistry } from './depNode';
import { holdPreview, holdPreviewId } from './holdPreview';

const extra = 'extra' as DepName;

function rig(action: Action, opts: { viewId?: string; params?: Record<string, unknown> } = {}) {
  const deps = createDepRegistry();
  const node = new ActionsNode(null, true, () => deps);
  const dispatcher = createDispatcher();
  node.registry.setDispatcher(dispatcher);
  node.registry.register(action);
  node.registry.register({ ...holdPreview(action), defaultBinding: [{ spec: held('u'), opts: { params: opts.params ?? {} } }] });
  const target = { getRuleCtx: (): RuleCtx | undefined => ({}) as RuleCtx };
  const ctx: DispatcherContext = {
    actions: node.registry, depRegistry: deps, activeToolId: null, hotkeyStack: [], entriesById: new Map(), apple: false,
    getRuleCtx: () => target.getRuleCtx(), ...(opts.viewId ? { viewId: opts.viewId } : {}),
  };
  const send = (phase: 'down' | 'up') => dispatcher.handleInput({
    kind: 'keyHeld', phase, key: 'u', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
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
    expect(seen).toEqual([{ viewId: 'minimap', op: 'union' }, { viewId: 'minimap', op: 'union' }]);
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
    defaultBinding: { spec: { kind: 'key', key: 'k' } },
  });
  const r = rig(action);
  expect(checkEnabled(action).enabled).toBe(true);
  r.registry.trigger(dynamicActionId('a'));
  r.key();
  r.press();
  r.release();
  expect(run).toHaveBeenCalledTimes(3);
});

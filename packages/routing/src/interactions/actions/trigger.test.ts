import { describe, expect, it, vi } from 'vitest';
import { ActionDisabledReason, type Action } from './action';
import { ActionsNode } from './ActionsProvider';
import { dynamicActionId } from './actionIds';
import { createDepRegistry } from './depNode';
import { createDispatcher } from '../dispatcher/dispatcher';

describe('ActionsRegistry.trigger', () => {
  it('shares one tuning read between the gate and the immediate invoker', () => {
    const { registry } = new ActionsNode(null, true, () => null);
    const id = dynamicActionId('test.snapshot');
    let reads = 0;
    const run = vi.fn();
    registry.register({
      id, label: 'Snapshot',
      enabled: (_deps, at, _carry, params) => at === params?.world ? true : ActionDisabledReason.NotApplicable,
      invoker: { timing: 'immediate', run },
    });
    registry.tune(id, { params: () => ({ world: { x: ++reads, y: 0 } }) });
    expect(registry.trigger(id)).toBe(true);
    expect(run).toHaveBeenCalledWith({}, { world: { x: 1, y: 0 } });
    expect(reads).toBe(1);
  });

  it('asks enabled at the world point its params carry', () => {
    const run = vi.fn();
    const seen: unknown[] = [];
    const rightHalf: Action = {
      id: 'test.right-half',
      label: 'Right half',
      enabled: (_deps, at) => {
        seen.push(at);
        return at && at.x > 0 ? true : ActionDisabledReason.NotApplicable;
      },
      invoker: { timing: 'immediate', run },
    };
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(rightHalf);
    expect(registry.trigger(dynamicActionId('test.right-half'), { world: { x: 5, y: 7 } })).toBe(true);
    expect(registry.trigger(dynamicActionId('test.right-half'), { world: { x: -5, y: 7 } })).toBe(false);
    expect(registry.trigger(dynamicActionId('test.right-half'), {})).toBe(false);
    expect(seen).toEqual([{ x: 5, y: 7 }, { x: -5, y: 7 }, undefined]);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('asks enabled, and preview and begin ask it too, in the view its params name', () => {
    const run = vi.fn();
    const preview = vi.fn();
    const detailOnly: Action = {
      id: 'test.detail-only',
      label: 'Detail only',
      enabled: (_deps, _at, _carry, _params, viewId) => (viewId === 'detail' ? true : ActionDisabledReason.NotApplicable),
      invoker: { timing: 'immediate', run },
      preview,
    };
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register(detailOnly);
    const id = dynamicActionId('test.detail-only');
    expect(registry.trigger(id, { world: { x: 1, y: 2 }, viewId: 'detail' })).toBe(true);
    expect(registry.trigger(id, { world: { x: 1, y: 2 }, viewId: 'overview' })).toBe(false);
    registry.preview(id, { viewId: 'detail' });
    registry.preview(id, { viewId: 'overview' });
    expect(run).toHaveBeenCalledTimes(1);
    expect(preview).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['point', { world: { x: 5, y: 7 } }, { world: { x: -5, y: 7 } }],
    ['view', { viewId: 'detail' }, { viewId: 'overview' }],
  ])('asks enabled at the %s a tuning gives, and preview and begin ask it too, one passed to them winning', (_what, there, elsewhere) => {
    const node = new ActionsNode(null, true, () => null);
    const { registry } = node;
    registry.setDispatcher(createDispatcher({ getAction: () => undefined }));
    const run = vi.fn();
    const preview = vi.fn();
    const enabled: Action['enabled'] = (_deps, at, _carry, _params, viewId) =>
      ((at !== undefined && at.x > 0) || viewId === 'detail' ? true : ActionDisabledReason.NotApplicable);
    registry.register({ id: 'test.run', label: 'Run', enabled, preview, invoker: { timing: 'immediate', run } });
    registry.register({ id: 'test.show', label: 'Show', enabled, preview });
    registry.register({ id: 'test.scrub', label: 'Scrub', enabled, invoker: { timing: 'ongoing', start: () => ({ onEnd: () => {} }) } });
    for (const id of ['test.run', 'test.show', 'test.scrub']) registry.tune(dynamicActionId(id), { params: () => there });
    expect(registry.trigger('test.run')).toBe(true);
    expect(registry.trigger(dynamicActionId('test.run'), elsewhere)).toBe(false);
    for (const id of ['test.run', 'test.show']) {
      registry.preview(id);
      registry.preview(dynamicActionId(id), elsewhere);
    }
    expect(preview).toHaveBeenCalledTimes(2);
    expect(registry.begin(dynamicActionId('test.scrub'), elsewhere)).toBeNull();
    expect(registry.begin('test.scrub')).not.toBeNull();
  });

  it('answers false when run throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register({ id: 'test.throws', label: 'Throws', invoker: { timing: 'immediate', run: () => { throw new Error('boom'); } } });
    expect(registry.trigger('test.throws')).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('answers false when run passes', () => {
    const { registry } = new ActionsNode(null, true, () => null);
    registry.register({ id: 'test.pass', label: 'Pass', invoker: { timing: 'immediate', run: () => 'pass' } });
    expect(registry.trigger('test.pass')).toBe(false);
  });

  it('reads paramsOf at the active scope, where trigger runs', () => {
    const run = vi.fn();
    const root = new ActionsNode(null, true, () => null);
    const canvas = new ActionsNode(root, false, () => null);
    canvas.mount();
    canvas.activate();
    root.registry.register({ id: 'test.insert', label: 'Insert', invoker: { timing: 'immediate', run } });
    canvas.registry.tune('test.insert', { params: { kind: 'ellipse' } });
    root.registry.trigger(dynamicActionId('test.insert'));
    expect(run.mock.calls[0]![1]).toEqual({ kind: 'ellipse' });
    expect(root.registry.paramsOf(dynamicActionId('test.insert'))).toEqual({ kind: 'ellipse' });
  });
});

describe('the deps trigger hands an action', () => {
  it('are its declared requires alone, as the dispatcher builds them', () => {
    const deps = createDepRegistry();
    (deps.register as (name: string, make: () => () => unknown) => void)('selection', () => () => ({ marker: 1 }));
    const node = new ActionsNode(null, true, () => deps);
    const seen: Record<string, unknown>[] = [];
    node.registry.register({ id: 'test.bare', label: 'Bare', invoker: { timing: 'immediate', run: (d) => { seen.push({ ...d }); } } });
    expect(node.registry.trigger(dynamicActionId('test.bare'))).toBe(true);
    expect(seen).toEqual([{}]);
  });
});

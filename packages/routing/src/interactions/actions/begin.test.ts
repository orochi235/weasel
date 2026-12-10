import { describe, expect, it, vi } from 'vitest';
import { ActionsNode } from './ActionsProvider';
import { dynamicActionId } from './actionIds';
import { ActionDisabledReason } from './action';
import { createDispatcher } from '../dispatcher/dispatcher';

describe('ActionsRegistry.begin', () => {
  it('starts the action it resolved, not the one the dispatcher’s scope holds at that id', () => {
    const root = new ActionsNode(null, true, () => null);
    root.registry.setDispatcher(createDispatcher({ getAction: (id) => root.registry.list().find((a) => a.id === id) }));
    const outer = vi.fn(() => ({ onEnd: () => {} }));
    root.registry.register({ id: 'test.scrub', label: 'Scrub', invoker: { timing: 'ongoing', start: outer } });
    const child = new ActionsNode(root, false, () => null);
    child.mount();
    const sibling = new ActionsNode(root, false, () => null);
    sibling.mount();
    sibling.activate();
    const inner = vi.fn(() => ({ onEnd: () => {} }));
    child.registry.register({ id: 'test.scrub', label: 'Scrub here', invoker: { timing: 'ongoing', start: inner } });
    expect(child.registry.begin(dynamicActionId('test.scrub'))).not.toBeNull();
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});

describe('ActionsRegistry.begin under a tuning', () => {
  it('hands the tuning’s params to a start and an update that carry none', () => {
    const node = new ActionsNode(null, true, () => null);
    node.registry.setDispatcher(createDispatcher({ getAction: (id) => node.registry.list().find((a) => a.id === id) }));
    const seen: unknown[] = [];
    node.registry.register({
      id: 'test.opacity', label: 'Opacity',
      invoker: { timing: 'ongoing', start: (ctx) => { seen.push(ctx.params); return { onMove: (m) => { seen.push(m.params); }, onEnd: () => {} }; } },
    });
    node.registry.tune(dynamicActionId('test.opacity'), { params: { step: 0.1 } });
    const control = node.registry.begin(dynamicActionId('test.opacity'))!;
    control.update();
    control.update({ value: 2 });
    expect(seen).toEqual([{ step: 0.1 }, { step: 0.1 }, { step: 0.1, value: 2 }]);
  });
});

describe('ActionsRegistry.begin over a handle in flight', () => {
  it('refuses a second start the first handle’s commit leaves unavailable', () => {
    const node = new ActionsNode(null, true, () => null);
    node.registry.setDispatcher(createDispatcher({ getAction: (id) => node.registry.list().find((a) => a.id === id) }));
    let selected = 1;
    const start = vi.fn(() => ({ onEnd: (_ctx: unknown, reason: string) => { if (reason === 'commit') selected = 0; } }));
    node.registry.register({
      id: 'test.consume', label: 'Consume', enabled: () => (selected > 0 ? true : ActionDisabledReason.SelectionRequired), invoker: { timing: 'ongoing', start },
    });
    expect(node.registry.begin(dynamicActionId('test.consume'))).not.toBeNull();
    expect(node.registry.begin(dynamicActionId('test.consume'))).toBeNull();
    expect(selected).toBe(0);
    expect(start).toHaveBeenCalledTimes(1);
  });
});

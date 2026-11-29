import { describe, expect, it, vi } from 'vitest';
import { ActionsNode } from './ActionsProvider';
import { dynamicActionId } from './actionIds';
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

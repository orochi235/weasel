/** A hold that holds itself, through a replacement of the action it holds, resolves as absent. */
import { describe, expect, it, vi } from 'vitest';
import type { Action } from './action';
import { ActionsNode } from './ActionsProvider';
import { holdPreview } from './holdPreview';

describe('a cyclic hold', () => {
  it('lists as absent and leaves every other action usable', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { registry } = new ActionsNode(null, true, () => null);
    const run = vi.fn();
    const a: Action = { id: 'a', label: 'A', invoker: { timing: 'immediate', run } };
    const hold = holdPreview(a);
    registry.register(hold);
    registry.register({ id: 'b', label: 'B', invoker: { timing: 'immediate', run } });
    registry.register({ ...holdPreview(hold), id: 'a' });
    expect(registry.list().map((x) => x.id)).toEqual(['b']);
    expect(registry.trigger('a')).toBe(false);
    expect(registry.trigger('b')).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

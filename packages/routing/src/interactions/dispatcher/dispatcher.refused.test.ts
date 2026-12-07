import { describe, expect, it, vi } from 'vitest';
import type { Action } from '../actions/action';
import { createDispatcher } from './dispatcher';
import { keyAEvent, makeCtx, makeRegistry } from './testing/dispatcherStubs';

const keyA = (id: string, run: () => void | 'pass', enabled?: () => true | string): Action => ({
  id, label: id, defaultBinding: { kind: 'key', key: 'a' }, invoker: { timing: 'immediate', run },
  ...(enabled ? { enabled } : {}),
});

describe("a key's refusal", () => {
  it('is told when every action the key reached refused it', () => {
    const refused = vi.fn();
    const ctx = makeCtx({ actions: makeRegistry([keyA('busy', vi.fn(), () => 'busy')]), refused });
    expect(createDispatcher().handleInput(keyAEvent, ctx)).toBe('unhandled');
    expect(refused).toHaveBeenCalledWith(expect.objectContaining({ reason: 'busy' }));
  });

  it('is not told when an action past its enabled gate passed the key on', () => {
    const refused = vi.fn();
    const passes = vi.fn((): 'pass' => 'pass');
    const ctx = makeCtx({ actions: makeRegistry([keyA('busy', vi.fn(), () => 'busy'), keyA('passes', passes)]), refused });
    expect(createDispatcher().handleInput(keyAEvent, ctx)).toBe('unhandled');
    expect(passes).toHaveBeenCalledOnce();
    expect(refused).not.toHaveBeenCalled();
  });
});

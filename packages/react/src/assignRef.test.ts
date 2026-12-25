import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { assignRef, attachRef, relayRef } from './assignRef';

describe('assignRef', () => {
  it('calls a callback ref with the value', () => {
    const ref = vi.fn();
    assignRef(ref, 'el');
    expect(ref).toHaveBeenCalledWith('el');
  });

  it('sets an object ref', () => {
    const ref = createRef<string>();
    assignRef(ref, 'el');
    expect(ref.current).toBe('el');
    assignRef(ref, null);
    expect(ref.current).toBeNull();
  });

  it('ignores a missing ref', () => {
    expect(() => assignRef<string>(undefined, 'el')).not.toThrow();
    expect(() => assignRef<string>(null, 'el')).not.toThrow();
  });
});

describe('attachRef', () => {
  it('detaches a callback ref through the cleanup it returned, not by calling it with null', () => {
    const cleanup = vi.fn();
    const ref = vi.fn(() => cleanup);
    const detach = attachRef(ref, 'el');
    expect(ref).toHaveBeenCalledWith('el');
    detach();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledTimes(1);
  });

  it('detaches a callback ref with no cleanup by calling it with null', () => {
    const ref = vi.fn();
    attachRef(ref, 'el')();
    expect(ref).toHaveBeenLastCalledWith(null);
  });

  it('sets an object ref and clears it on detach', () => {
    const ref = createRef<string>();
    const detach = attachRef(ref, 'el');
    expect(ref.current).toBe('el');
    detach();
    expect(ref.current).toBeNull();
  });
});

describe('relayRef', () => {
  it('returns a cleanup that releases the component and then runs the callback ref\'s own cleanup', () => {
    const order: string[] = [];
    const ref = vi.fn(() => () => { order.push('ref'); });
    const cleanup = relayRef(ref, 'el', () => { order.push('own'); });
    cleanup?.();
    expect(order).toEqual(['own', 'ref']);
    expect(ref).toHaveBeenCalledTimes(1);
  });

  it('releases and writes null into the ref when handed null, as React 18 detaches', () => {
    const ref = createRef<string>();
    const order: string[] = [];
    const release = vi.fn(() => order.push(`release with ${String(ref.current)}`));
    relayRef(ref, 'el', release);
    expect(relayRef(ref, null, release)).toBeUndefined();
    expect(release).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['release with el']);
    expect(ref.current).toBeNull();
  });
});

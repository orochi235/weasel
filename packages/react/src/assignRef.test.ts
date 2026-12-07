import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { assignRef, attachRef } from './assignRef';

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

import { describe, it, expect, vi } from 'vitest';
import type { PointerContextValue } from '@weasel-js/routing/react';
import { createPointerFollower } from './pointerFollower';

/** A pointer store whose `move` calls its subscribers. */
function store() {
  const subs = new Set<() => void>();
  const value = {
    get: () => null,
    subscribe: (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; },
  } as unknown as PointerContextValue;
  return { value, move: () => { for (const fn of subs) fn(); } };
}

describe('createPointerFollower', () => {
  it('lets go of the store it followed when the next deps carry no pointer', () => {
    const onMove = vi.fn();
    const follower = createPointerFollower(onMove);
    const old = store();
    follower.follow(old.value);
    follower.follow(undefined);
    expect(follower.pointer()).toBeNull();
    old.move();
    expect(onMove).not.toHaveBeenCalled();
  });
});

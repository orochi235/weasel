import { describe, expect, it, vi } from 'vitest';
import { createClaims } from './claims';

describe('createClaims', () => {
  it('shows the newest owner, and uncovers the one beneath when it leaves', () => {
    const claims = createClaims<string>();
    expect(claims.current()).toBeUndefined();
    const a = claims.claim('a');
    const b = claims.claim('b');
    expect(claims.current()).toBe('b');
    b.release();
    expect(claims.current()).toBe('a');
    a.release();
    expect(claims.current()).toBeUndefined();
    expect(claims.all()).toEqual([]);
  });

  it('holds two claims of one value apart', () => {
    const claims = createClaims<string>();
    const first = claims.claim('x');
    claims.claim('y');
    claims.claim('x');
    first.release();
    first.release();
    expect(claims.all()).toEqual(['y', 'x']);
  });

  it('changes a buried owner without uncovering it', () => {
    const claims = createClaims<string>();
    const a = claims.claim('a');
    const b = claims.claim('b');
    a.set('a2');
    expect(claims.current()).toBe('b');
    b.release();
    expect(claims.current()).toBe('a2');
  });

  it('hands back one frozen array until a change', () => {
    const claims = createClaims<string>();
    expect(claims.all()).toBe(claims.all());
    const a = claims.claim('a');
    const all = claims.all();
    expect(Object.isFrozen(all)).toBe(true);
    a.set('a');
    a.raise();
    expect(claims.all()).toBe(all);
    a.set('b');
    expect(claims.all()).toEqual(['b']);
    expect(all).toEqual(['a']);
  });

  it('takes a change made from inside the notify of another', () => {
    const claims = createClaims<number>();
    const a = claims.claim(0);
    const seen: (number | undefined)[] = [];
    claims.subscribe(() => {
      seen.push(claims.current());
      if (claims.current() === 1) a.set(2);
    });
    a.set(1);
    expect(seen).toEqual([1, 2]);
    a.release();
    expect(claims.all()).toEqual([]);
  });

  it('does nothing through a released claim, telling no one', () => {
    const claims = createClaims<string>();
    const a = claims.claim('a');
    claims.claim('b');
    a.release();
    const heard = vi.fn();
    claims.subscribe(heard);
    a.set('z');
    a.raise();
    a.release();
    expect(claims.all()).toEqual(['b']);
    expect(heard).not.toHaveBeenCalled();
  });
});

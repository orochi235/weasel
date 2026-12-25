import { describe, expect, it, vi } from 'vitest';
import type { ViewRegistration } from './viewRegistry';
import { createViewIdClaims } from './viewIdClaims';

function claims() {
  const held = new Map<string, ViewRegistration>();
  const claim = createViewIdClaims({
    get: (id) => held.get(id),
    add: (reg) => { held.set(reg.id, reg); },
    remove: (reg) => held.get(reg.id) === reg && held.delete(reg.id),
    changed: () => {},
  });
  return { held, claim };
}

const view = (id: string) => ({ id }) as ViewRegistration;

describe('createViewIdClaims', () => {
  it('lets each of two holders rebuilding in one task take its own id back from its waiter', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { held, claim } = claims();
    const [a, aWait, b, bWait] = [view('a'), view('a'), view('b'), view('b')];
    const [ownA, ownB] = [{}, {}];
    const releaseA = claim(a, ownA);
    claim(aWait, {});
    const releaseB = claim(b, ownB);
    claim(bWait, {});
    releaseA();
    releaseB();
    const a2 = view('a'), b2 = view('b');
    claim(a2, ownA);
    claim(b2, ownB);
    expect(held.get('a')).toBe(a2);
    expect(held.get('b')).toBe(b2);
    vi.restoreAllMocks();
  });

  it('keeps an id with the waiter promoted to it when a different view claims it in the same task', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { held, claim } = claims();
    const [a, b, c] = [view('x'), view('x'), view('x')];
    const releaseA = claim(a, {});
    claim(b, {});
    releaseA();
    claim(c, {});
    expect(held.get('x')).toBe(b);
    vi.restoreAllMocks();
  });

  it('gives a waiting view that rebuilds its place in the queue', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { held, claim } = claims();
    const [holder, first, second] = [view('x'), view('x'), view('x')];
    const ownFirst = {};
    const releaseHolder = claim(holder, {});
    const releaseFirst = claim(first, ownFirst);
    claim(second, {});
    releaseFirst();
    const rebuilt = view('x');
    claim(rebuilt, ownFirst);
    releaseHolder();
    expect(held.get('x')).toBe(rebuilt);
    vi.restoreAllMocks();
  });
});

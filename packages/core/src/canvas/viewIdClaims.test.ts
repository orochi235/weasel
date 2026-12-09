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
    const releaseA = claim(a);
    claim(aWait);
    const releaseB = claim(b);
    claim(bWait);
    releaseA();
    releaseB();
    const a2 = view('a'), b2 = view('b');
    claim(a2);
    claim(b2);
    expect(held.get('a')).toBe(a2);
    expect(held.get('b')).toBe(b2);
    vi.restoreAllMocks();
  });
});

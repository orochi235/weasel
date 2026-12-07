import { describe, it, expect } from 'vitest';
import { sameOutcome } from './conflictKeys';
import type { RegistryEntry } from './registry';

const row = (params: unknown): RegistryEntry => ({ ownerId: 'a', actionId: 'go', params } as RegistryEntry);

describe('sameOutcome — params', () => {
  it('ends on params that each refer to themselves', () => {
    const a: Record<string, unknown> = { n: 1 };
    a.self = a;
    const b: Record<string, unknown> = { n: 1 };
    b.self = b;
    expect(sameOutcome([row(a), row(b)])).toBe(true);
  });

  it('tells cyclic params apart where they differ', () => {
    const a: Record<string, unknown> = { n: 1 };
    a.self = a;
    const b: Record<string, unknown> = { n: 2 };
    b.self = b;
    expect(sameOutcome([row(a), row(b)])).toBe(false);
  });

  it('reads two distinct dates as different params', () => {
    expect(sameOutcome([row({ at: new Date(0) }), row({ at: new Date(1000) })])).toBe(false);
  });

  it('reads one object in both as the same params', () => {
    const model = new Map([['k', 1]]);
    expect(sameOutcome([row({ model }), row({ model })])).toBe(true);
  });

  it('still reads equal plain params as the same', () => {
    expect(sameOutcome([row({ kind: 'wheel', at: [1, 2] }), row({ kind: 'wheel', at: [1, 2] })])).toBe(true);
  });
});

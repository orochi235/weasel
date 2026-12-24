/**
 * Bundling two feature's entries into one registry. Order is the whole
 * contract: `scopeBindings` emits in entry order and `matchSorted` breaks
 * same-specificity ties by declaration order, so a merge that reorders
 * silently changes which binding wins.
 */
import { describe, expect, it } from 'vitest';
import { mergeContributions } from './merge';
import { scopeBindings } from './assemble';
import type { Contribution } from './types';

const entry = (id: string, actionId: string): Contribution => ({
  id,
  eligibility: { always: true },
  bindings: [{ spec: { kind: 'click' }, actionId }],
});

describe('mergeContributions', () => {
  it('keeps bundle order, so the first bundle still wins a tie', () => {
    const merged = mergeContributions([entry('a', 'a.click')], [entry('b', 'b.click')]);
    const scoped = scopeBindings(merged, { focusedId: null });
    expect(scoped.map((s) => s.binding.actionId)).toEqual(['a.click', 'b.click']);
  });

  it('throws naming the duplicate id', () => {
    // Dropping one silently is how a feature loses its bindings with no
    // diagnostic — the failure class this registry exists to reduce.
    expect(() => mergeContributions([entry('dup', 'x')], [entry('dup', 'y')]))
      .toThrow(/dup/);
  });

  it('throws naming a dep two bundles both provide', () => {
    // Routing's own DepSchema is empty; core fills it. The name is opaque here.
    const withDep = (id: string): Contribution => ({
      ...entry(id, `${id}.click`),
      deps: { camera: () => 1 } as unknown as Contribution['deps'],
    });
    expect(() => mergeContributions([withDep('a')], [withDep('b')]))
      .toThrow(/"camera" is provided by both "a" and "b"/);
  });

  it('allows a source to fill an omitted optional dep', () => {
    const a = { ...entry('a', 'a.click'), deps: { camera: undefined } as unknown as Contribution['deps'] };
    const b = { ...entry('b', 'b.click'), deps: { camera: () => 1 } as unknown as Contribution['deps'] };
    expect(mergeContributions([a], [b])).toEqual([a, b]);
  });

  it('merges no bundles into no entries', () => {
    expect(mergeContributions()).toEqual([]);
  });
});

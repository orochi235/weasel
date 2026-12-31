/** The nodes another scene's ops removed are held weakly, and their entries do not outlive them. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPeerTakes } from './nodeLineage';
import { asNodeId } from '../types';

/** A WeakRef whose target is collected when the test says so. */
class CollectableRef<T extends object> {
  static live = new Set<object>();
  constructor(private readonly target: T) {}
  deref(): T | undefined {
    return CollectableRef.live.has(this.target) ? this.target : undefined;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  CollectableRef.live.clear();
});

describe('createPeerTakes', () => {
  it('holds about twice the live entries however many collected nodes it noted', () => {
    vi.stubGlobal('WeakRef', CollectableRef);
    const takes = createPeerTakes();
    const kept = { id: 'kept' };
    CollectableRef.live.add(kept);
    takes.note(asNodeId('kept'), kept);
    for (let i = 0; i < 10_000; i++) takes.note(asNodeId(`gone${i}`), {});
    expect(takes.size()).toBeLessThan(200);
    expect(takes.back(asNodeId('kept'))).toBe(kept);
  });

  it('gives back a node noted again under an id whose first node is gone', () => {
    vi.stubGlobal('WeakRef', CollectableRef);
    const takes = createPeerTakes();
    const again = { id: 'a' };
    takes.note(asNodeId('a'), {});
    CollectableRef.live.add(again);
    takes.note(asNodeId('a'), again);
    for (let i = 0; i < 200; i++) takes.note(asNodeId(`gone${i}`), {});
    expect(takes.back(asNodeId('a'))).toBe(again);
  });
});

it('consumes collected slots above a retained removal in reverse order', () => {
  vi.stubGlobal('WeakRef', CollectableRef);
  const takes = createPeerTakes();
  const id = asNodeId('reused');
  const kept = {};
  CollectableRef.live.add(kept);
  takes.note(id, kept);
  for (let i = 0; i < 300; i++) takes.note(id, {});
  for (let i = 0; i < 300; i++) expect(takes.back(id)).toBeUndefined();
  expect(takes.back(id)).toBe(kept);
  expect(takes.size()).toBe(0);
});

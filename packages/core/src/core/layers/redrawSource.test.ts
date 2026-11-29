import { describe, expect, it } from 'vitest';
import { subscribeToSources } from './redrawSource';

describe('subscribeToSources', () => {
  it('undoes the subscriptions it made when a later source throws on subscribe', () => {
    const live = new Set<string>();
    const source = (id: string) => ({ subscribe: () => { live.add(id); return () => live.delete(id); } });
    const broken = { subscribe: (): () => void => { throw new Error('nope'); } };
    expect(() => subscribeToSources([source('a'), source('b'), broken])(() => {})).toThrow('nope');
    expect([...live]).toEqual([]);
  });

  it('unsubscribes every source when an earlier one throws, then rethrows', () => {
    const offs: string[] = [];
    const sources = [
      { subscribe: () => () => { offs.push('a'); throw new Error('a failed'); } },
      { subscribe: () => () => { offs.push('b'); } },
    ];
    const off = subscribeToSources(sources)(() => {});
    expect(off).toThrow('a failed');
    expect(offs).toEqual(['a', 'b']);
  });
});

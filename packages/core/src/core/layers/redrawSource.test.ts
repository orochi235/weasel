import { describe, expect, it, vi } from 'vitest';
import { liveSources, subscribeToSources } from './redrawSource';

describe('subscribeToSources', () => {
  it('keeps each listener on the sources read when it subscribed', () => {
    const first = vi.fn(() => vi.fn());
    const second = vi.fn(() => vi.fn());
    let source = { subscribe: first };
    const subscribe = subscribeToSources(() => [source]);
    const one = vi.fn();
    const two = vi.fn();
    const offOne = subscribe(one);
    source = { subscribe: second };
    const offTwo = subscribe(two);
    expect(first).toHaveBeenCalledExactlyOnceWith(one);
    expect(first.mock.results[0]?.value).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith(two);
    offOne();
    offTwo();
  });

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

describe('liveSources', () => {
  function counted() {
    const listeners = new Set<() => void>();
    let subscribes = 0;
    return {
      listeners,
      subscribes: () => subscribes,
      subscribe: (l: () => void) => { subscribes++; listeners.add(l); return () => { listeners.delete(l); }; },
      notify: () => { for (const l of [...listeners]) l(); },
    };
  }

  it('moves every listener onto the list it is handed', () => {
    const a = counted();
    const b = counted();
    let list = [a];
    const live = liveSources(() => list);
    const one = vi.fn();
    const two = vi.fn();
    const offOne = live.subscribe(one);
    const offTwo = live.subscribe(two);
    list = [b];
    live.reconcile(list);
    expect(a.listeners.size).toBe(0);
    b.notify();
    expect(one).toHaveBeenCalledOnce();
    expect(two).toHaveBeenCalledOnce();
    offOne();
    offTwo();
    expect(b.listeners.size).toBe(0);
  });

  it('does nothing for the same sources in a new array, or with nobody subscribed', () => {
    const a = counted();
    const live = liveSources(() => [a]);
    live.reconcile([a]);
    expect(a.subscribes()).toBe(0);
    const off = live.subscribe(() => {});
    live.reconcile([a]);
    expect(a.subscribes()).toBe(1);
    off();
    live.reconcile([]);
    expect(a.listeners.size).toBe(0);
  });

  it('undoes a reconcile\'s own subscriptions when one throws, and tries again on the next', () => {
    const a = counted();
    const b = counted();
    let fail = true;
    const flaky = { subscribe: (l: () => void) => { if (fail) throw new Error('nope'); return b.subscribe(l); } };
    const live = liveSources(() => []);
    const off = live.subscribe(() => {});
    expect(() => live.reconcile([a, flaky])).toThrow('nope');
    expect(a.listeners.size).toBe(0);
    fail = false;
    live.reconcile([a, flaky]);
    expect(a.listeners.size).toBe(1);
    expect(b.listeners.size).toBe(1);
    off();
    expect(a.listeners.size + b.listeners.size).toBe(0);
  });

  it('cleans up a source that notifies during subscription and skips later sources', () => {
    const next = counted();
    const later = counted();
    const immediate = { subscribe(listener: () => void) {
      const off = next.subscribe(listener);
      listener();
      return off;
    } };
    const live = liveSources(() => []);
    const off = live.subscribe(() => off());
    live.reconcile([immediate, later]);
    expect(next.listeners.size).toBe(0);
    expect(later.subscribes()).toBe(0);
    const fresh = live.subscribe(() => {});
    live.reconcile([immediate, later]);
    expect(next.listeners.size).toBe(1);
    expect(later.listeners.size).toBe(1);
    fresh();
  });

  it('skips new sources when an old source tears down the listener', () => {
    const next = counted();
    const source = { subscribe: () => () => off() };
    const live = liveSources(() => [source]);
    const off = live.subscribe(() => {});
    live.reconcile([next]);
    expect(next.subscribes()).toBe(0);
  });

  it('lets the rest unsubscribe when one throws, then rethrows', () => {
    const b = counted();
    const broken = { subscribe: () => () => { throw new Error('off failed'); } };
    const live = liveSources(() => [broken, b]);
    live.subscribe(() => {});
    expect(() => live.reconcile([])).toThrow('off failed');
    expect(b.listeners.size).toBe(0);
  });
});

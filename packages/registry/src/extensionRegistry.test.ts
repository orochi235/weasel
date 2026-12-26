import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { createExtensionRegistry, ExtensionConflictError, type ExtensionRegistry } from './extensionRegistry';

const make = (parent?: ExtensionRegistry<string>) =>
  createExtensionRegistry<string>({ kind: 'thing', ...(parent ? { parent } : {}) });

/** `made` as a registry another module wrote. */
const foreign = (made: ExtensionRegistry<string>): ExtensionRegistry<string> => ({
  name: made.name, parent: null, own: made.own, register: made.register, clear: made.clear,
  get: made.get, has: made.has, entries: () => made.entries(), subscribe: made.subscribe, getVersion: made.getVersion,
});

describe('createExtensionRegistry', () => {
  it('is idempotent on the same value, holding the id until every release runs', () => {
    const r = make();
    const a = r.register('x', 'one');
    const b = r.register('x', 'one');
    a();
    expect(r.get('x')).toBe('one');
    a(); // a second call of one release does nothing
    expect(r.get('x')).toBe('one');
    b();
    expect(r.has('x')).toBe(false);
  });

  it('throws on a different value unless the call replaces', () => {
    const r = make();
    const first = r.register('x', 'one');
    expect(() => r.register('x', 'two')).toThrow(ExtensionConflictError);
    expect(r.get('x')).toBe('one');
    const second = r.register('x', 'two', { replace: true });
    expect(r.get('x')).toBe('two');
    first(); // displaced: its release no longer holds the id
    expect(r.get('x')).toBe('two');
    second();
    expect(r.has('x')).toBe(false);
  });

  it('refuses to register undefined, which `get` could not tell from no registration', () => {
    const r = createExtensionRegistry<string | undefined>({ kind: 'thing' });
    expect(() => r.register('x', undefined)).toThrow(TypeError);
    expect(r.has('x')).toBe(false);
    r.register('x', 'f');
    expect(() => r.register('x', 'g')).toThrow(ExtensionConflictError);
  });

  it('keeps isolated registries apart under the same id', () => {
    const a = make();
    const b = make();
    a.register('x', 'for a');
    b.register('x', 'for b');
    expect([a.get('x'), b.get('x')]).toEqual(['for a', 'for b']);
  });

  it('resolves a parent’s ids for every child, and shadows one only on replace', () => {
    const shared = make();
    const one = make(shared);
    const two = make(shared);
    shared.register('x', 'shared');
    expect([one.get('x'), two.get('x')]).toEqual(['shared', 'shared']);
    expect(() => one.register('x', 'mine')).toThrow(ExtensionConflictError);
    const off = one.register('x', 'mine', { replace: true });
    expect([one.get('x'), two.get('x')]).toEqual(['mine', 'shared']);
    expect(one.entries().map((e) => [e.key, e.value])).toEqual([['x', 'mine']]);
    off();
    expect(one.get('x')).toBe('shared');
    expect(one.own.has('x')).toBe(false);
  });

  it('holds a value its parent already resolves to through the parent, without a copy', () => {
    const parent = make();
    const child = make(parent);
    const heard = vi.fn();
    child.subscribe(heard);
    const offParent = parent.register('x', 'f', { source: 'kit' });
    const version = child.getVersion();
    heard.mockClear();
    const off = child.register('x', 'f', { source: 'plugin' });
    expect([child.getVersion(), heard.mock.calls.length, child.own.has('x')]).toEqual([version, 0, false]);
    expect(child.entries()[0]!.source).toBe('kit');
    parent.register('x', 'g', { replace: true });
    expect(child.get('x')).toBe('g');
    off(); // displaced along with the parent's 'f'
    expect(child.get('x')).toBe('g');
    offParent();
  });

  it('takes over an id its parent drops while the child still holds it', () => {
    const parent = make();
    const child = make(parent);
    const offParent = parent.register('x', 'f');
    parent.register('y', 'p');
    const a = child.register('x', 'f', { source: 'plugin' });
    const b = child.register('x', 'f');
    offParent();
    expect(child.get('x')).toBe('f');
    expect(child.entries().map((e) => [e.key, e.source])).toEqual([['x', 'plugin'], ['y', undefined]]);
    a();
    expect(child.get('x')).toBe('f');
    b();
    expect(child.has('x')).toBe(false);
  });

  it('goes on holding through its parent when the parent releases and registers the id again in one tick', async () => {
    const parent = make();
    const child = make(parent);
    const off = parent.register('x', 'f');
    const mine = child.register('x', 'f');
    off();
    parent.register('x', 'f');
    await Promise.resolve();
    expect(child.own.has('x')).toBe(false);
    parent.register('x', 'g', { replace: true });
    expect(child.get('x')).toBe('g');
    mine();
    expect(child.get('x')).toBe('g');
  });

  it('follows its parent to a different value the parent releases and registers in one tick', async () => {
    const parent = make();
    const child = make(parent);
    const off = parent.register('x', 'f');
    const mine = child.register('x', 'f');
    off();
    const offG = parent.register('x', 'g');
    await Promise.resolve();
    expect(child.get('x')).toBe('g');
    expect(child.own.has('x')).toBe(false);
    mine();
    offG();
    expect(child.has('x')).toBe(false);
  });

  it('keeps an id it takes over once the tick passes', async () => {
    const parent = make();
    const child = make(parent);
    const off = parent.register('x', 'f');
    child.register('x', 'f');
    off();
    await Promise.resolve();
    expect(child.own.get('x')).toBe('f');
  });

  it('never tells its listeners an id it holds is gone while it takes it over', () => {
    const parent = make();
    const child = make(parent);
    const seen: (string | undefined)[] = [];
    child.subscribe(() => { seen.push(child.get('x')); });
    const off = parent.register('x', 'f');
    child.register('x', 'f');
    seen.length = 0;
    off();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((v) => v === 'f')).toBe(true);
  });

  it('shows a child listener every id it holds while a parent clear makes it take several over', () => {
    const parent = make();
    const child = make(parent);
    parent.register('x', 'f');
    parent.register('y', 'g');
    child.register('x', 'f');
    child.register('y', 'g');
    const seen: [string | undefined, string | undefined][] = [];
    child.subscribe(() => { seen.push([child.get('x'), child.get('y')]); });
    parent.clear();
    expect(seen).toEqual([['f', 'g']]);
  });

  it('answers for an id it holds while an older parent listener runs before the child takes it over', () => {
    const parent = make();
    const child = make(parent);
    const reads: unknown[] = [];
    parent.subscribe(() => {
      reads.push([child.get('x'), child.has('x'), child.entries().map((e) => [e.key, e.value])]);
    });
    const off = parent.register('x', 'f');
    child.register('x', 'f');
    reads.length = 0;
    off();
    expect(reads).toEqual([['f', true, [['x', 'f']]]]);
    expect(child.own.get('x')).toBe('f');
  });

  it('ends a hold through its parent when it releases it', () => {
    const parent = make();
    const child = make(parent);
    parent.register('x', 'f');
    const off = child.register('x', 'f');
    off();
    parent.register('x', 'g', { replace: true })();
    expect(child.has('x')).toBe(false);
  });

  it('reports a parent’s changes to a child’s subscribers', () => {
    const shared = make();
    const child = make(shared);
    const heard = vi.fn();
    const off = child.subscribe(heard);
    const v = child.getVersion();
    shared.register('y', 'later');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(child.getVersion()).toBeGreaterThan(v);
    expect(child.entries().map((e) => e.key)).toEqual(['y']);
    off();
  });

  it('clear drops its own ids and leaves outstanding releases inert', () => {
    const r = make();
    const off = r.register('x', 'one');
    r.clear();
    expect(r.has('x')).toBe(false);
    r.register('x', 'two');
    off();
    expect(r.get('x')).toBe('two');
  });

  it('compares with `same` when given one', () => {
    const r = createExtensionRegistry<{ v: number }>({ kind: 'thing', same: (a, b) => a.v === b.v });
    r.register('x', { v: 1 });
    expect(() => r.register('x', { v: 1 })).not.toThrow();
    expect(() => r.register('x', { v: 2 })).toThrow(/thing "x"/);
  });

  it('keeps a listener\'s own subscription to the parent when its subscription to a child ends', () => {
    const parent = make();
    const child = make(parent);
    const onChange = vi.fn();
    parent.subscribe(onChange);
    child.own.subscribe(onChange);
    child.subscribe(onChange)();
    parent.register('a', 'one');
    expect(onChange).toHaveBeenCalledTimes(1);
    child.register('b', 'two');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('lists its ids and its parent\'s in the order each was first registered', () => {
    const parent = make();
    const child = make(parent);
    child.register('a', 'one');
    parent.register('b', 'two');
    parent.register('c', 'three');
    child.register('c', 'mine', { replace: true });
    expect(child.entries().map((e) => [e.key, e.value])).toEqual([['a', 'one'], ['b', 'two'], ['c', 'mine']]);
  });

  it('keeps an id in place when it is released and registered again in the same tick', async () => {
    const r = make();
    const offX = r.register('x', 'one');
    r.register('y', 'two');
    offX();
    expect(r.has('x')).toBe(false);
    const offAgain = r.register('x', 'one');
    expect(r.entries().map((e) => e.key)).toEqual(['x', 'y']);
    const child = make(r);
    const offA = child.register('a', 'mine');
    child.register('b', 'mine');
    offA();
    child.register('a', 'mine');
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y', 'a', 'b']);
    offAgain();
    await Promise.resolve();
    r.register('x', 'one');
    expect(r.entries().map((e) => e.key)).toEqual(['y', 'x']);
  });

  it('keeps an id in place when it is released and registered again in one tick while its parent holds it too', () => {
    const parent = make();
    const child = make(parent);
    const offX = child.register('x', 'v');
    child.register('y', 'w');
    parent.register('x', 'v');
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
    offX();
    child.register('x', 'v');
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
  });

  it('puts an id it releases at its parent\'s place at once, not a tick later', async () => {
    const parent = make();
    const child = make(parent);
    const off = child.register('x', 'mine');
    parent.register('y', 'p');
    parent.register('x', 'p');
    off();
    const now = child.entries().map((e) => e.key);
    await Promise.resolve();
    parent.register('z', 'p');
    expect(now).toEqual(['y', 'x']);
    expect(child.entries().map((e) => e.key)).toEqual(['y', 'x', 'z']);
  });

  it('orders its ids among those of a parent another module made', () => {
    const parent = foreign(make());
    const child = make(parent);
    parent.register('a', 'p');
    child.register('x', 'c');
    parent.register('b', 'p');
    expect(child.entries().map((e) => e.key)).toEqual(['a', 'x', 'b']);
  });

  it('orders its ids among those of a registry another module made further up', () => {
    const top = foreign(make());
    const child = make(make(top));
    top.register('a', 'p');
    child.register('b', 'c');
    top.register('c', 'p');
    child.register('d', 'c');
    expect(child.entries().map((e) => e.key)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('ends a hold through its parent released by a listener while the parent hands the id back', async () => {
    const parent = make();
    const child = make(parent);
    const offParent = parent.register('x', 'v');
    const offChild = child.register('x', 'v');
    offParent();
    let released = false;
    child.subscribe(() => {
      if (released) return;
      released = true;
      offChild();
    });
    const offParentAgain = parent.register('x', 'v');
    await Promise.resolve();
    expect(released).toBe(true);
    offParentAgain();
    expect(child.has('x')).toBe(false);
  });

  it('reorders its entries when registering again in one tick turns its own copy into a hold through its parent', () => {
    const parent = make();
    const child = make(parent);
    const offX = child.register('x', 'v');
    parent.register('y', 'p');
    parent.register('x', 'v');
    const versions: number[] = [];
    child.subscribe(() => { versions.push(child.getVersion()); });
    offX();
    expect(child.entries().map((e) => e.key)).toEqual(['y', 'x']);
    const offLean = child.register('x', 'v');
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
    expect(versions.at(-1)).toBe(child.getVersion());
    offLean();
    expect(child.entries().map((e) => e.key)).toEqual(['y', 'x']);
    expect(versions.at(-1)).toBe(child.getVersion());
  });

  it('calls a child listener once when it takes over an id its parent drops', () => {
    const parent = make();
    const child = make(parent);
    const release = parent.register('x', 'v');
    child.register('x', 'v');
    const listener = vi.fn();
    child.subscribe(listener);
    release();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(child.get('x')).toBe('v');
  });

  it('keeps the place of an id a child overrides when the parent releases it', () => {
    const parent = make();
    const child = make(parent);
    const release = parent.register('x', 'p');
    child.register('y', 'b');
    child.register('x', 'c', { replace: true });
    release();
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
  });
});

it('inherits null as a registered value', () => {
  const parent = createExtensionRegistry<string | null>({ kind: 'thing' });
  const child = createExtensionRegistry({ kind: 'thing', parent });
  parent.register('a', null);
  expect(child.get('a')).toBeNull();
  expect(() => child.register('a', 'new')).toThrow(ExtensionConflictError);
});

it('holds the replacement registered from an earlier parent listener', () => {
  const parent = createExtensionRegistry<string>({ kind: 'thing' });
  const child = createExtensionRegistry({ kind: 'thing', parent });
  parent.register('a', 'old');
  parent.subscribe(() => {
    if (parent.get('a') === 'new') child.register('a', 'new');
  });
  child.register('a', 'old');
  parent.register('a', 'new', { replace: true })();
  expect(child.get('a')).toBe('new');
});

it('takes over the resolved identity for an equivalent registration', async () => {
  const parent = createExtensionRegistry<{ v: number }>({ kind: 'thing', same: (a, b) => a.v === b.v });
  const child = createExtensionRegistry({ kind: 'thing', parent, same: (a, b) => a.v === b.v });
  const first = { v: 1 };
  const off = parent.register('a', first);
  child.register('a', { v: 1 });
  off();
  expect(child.get('a')).toBe(first);
  const second = { v: 1 };
  const releaseSecond = parent.register('a', second);
  await Promise.resolve();
  releaseSecond();
  expect(child.get('a')).toBe(second);
});

it('agrees with the parent on order after a listener queues a registration', async () => {
  const parent = createExtensionRegistry<string>({ kind: 'thing' });
  const child = createExtensionRegistry({ kind: 'thing', parent });
  const off = parent.register('a', 'first');
  parent.register('b', 'second');
  parent.subscribe(() => {
    if (!parent.has('a')) queueMicrotask(() => parent.register('a', 'third'));
  });
  off();
  await Promise.resolve();
  expect(parent.entries().map((e) => e.key)).toEqual(['b', 'a']);
  expect(child.entries().map((e) => e.key)).toEqual(['b', 'a']);
});

it('lets go of a value its parent dropped, with nothing reading or listening since', async () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const parent = createExtensionRegistry<object>({ kind: 'thing' });
  const child = createExtensionRegistry({ kind: 'thing', parent });
  const registered = (() => {
    const value = {};
    const off = parent.register('a', value);
    expect(child.entries()).toHaveLength(1);
    off();
    return new WeakRef(value);
  })();
  await new Promise((resolve) => { setTimeout(resolve, 0); });
  gc();
  expect(registered.deref()).toBeUndefined();
  expect(child.entries()).toHaveLength(0);
});

it('gives the same entries while a reader holds them and nothing changes', () => {
  const parent = createExtensionRegistry<string>({ kind: 'thing' });
  const child = createExtensionRegistry({ kind: 'thing', parent });
  parent.register('a', 'v');
  const read = child.entries();
  expect(child.entries()).toBe(read);
});

describe('a hold through a parent that replaces its value', () => {
  const setup = () => {
    const parent = make();
    return { parent, child: make(parent) };
  };

  it('ends even if an earlier parent listener drops the id or puts the first value back', () => {
    for (const after of [(p: ExtensionRegistry<string>) => p.clear(), (p: ExtensionRegistry<string>) => p.register('x', 'old', { replace: true })()]) {
      const { parent, child } = setup();
      parent.register('x', 'old');
      parent.subscribe(() => { if (parent.get('x') === 'new') after(parent); });
      child.register('x', 'old');
      parent.register('x', 'new', { replace: true });
      expect(child.has('x')).toBe(false);
      expect(child.own.has('x')).toBe(false);
    }
  });

  it('leaves the id at the parent\'s place for every listener, and the child\'s own', () => {
    const { parent, child } = setup();
    const orders: string[][] = [];
    const read = () => { orders.push(child.entries().map((e) => e.key)); };
    const off = child.register('x', 'v');
    parent.register('y', 'p');
    parent.register('x', 'v');
    parent.subscribe(read);
    off();
    child.register('x', 'v');
    read();
    child.subscribe(read);
    parent.register('x', 'w', { replace: true });
    expect(orders).toEqual([['x', 'y'], ['y', 'x'], ['y', 'x']]);
  });

  it('answers with a value the parent releases and registers anew in one tick as soon as it is there', () => {
    const { parent, child } = setup();
    const seen: unknown[] = [];
    const off = parent.register('x', 'old');
    parent.subscribe(() => {
      seen.push(child.get('x'), child.entries().map((e) => e.value));
      if (parent.get('x') === 'new') child.register('x', 'new');
    });
    child.register('x', 'old');
    off();
    parent.register('x', 'new');
    expect(seen).toEqual(['old', ['old'], 'new', ['new']]);
    expect([child.get('x'), child.own.has('x')]).toEqual(['new', false]);
  });
});

it('ends a hold on a foreign parent\'s replacement once a lookup has seen it, though the parent then drops the id', () => {
  const made = make();
  const parent = foreign(made);
  const child = make(parent);
  made.register('x', 'old');
  const read: unknown[] = [];
  parent.subscribe(() => {
    if (parent.get('x') !== 'new') return;
    read.push(child.get('x'));
    parent.clear();
  });
  child.register('x', 'old');
  parent.register('x', 'new', { replace: true });
  expect(read).toEqual(['new']);
  expect([child.get('x'), child.own.has('x')]).toEqual([undefined, false]);
});

it('keeps the identity it last inherited for an id it took over, when the parent registers an equivalent and drops it in the tick', async () => {
  const same = (a: { v: number }, b: { v: number }) => a.v === b.v;
  const parent = createExtensionRegistry<{ v: number }>({ kind: 'thing', same });
  const child = createExtensionRegistry({ kind: 'thing', parent, same });
  const first = { v: 1 };
  const second = { v: 1 };
  const off = parent.register('a', first);
  parent.subscribe(() => { if (parent.get('a') === second) parent.clear(); });
  child.register('a', first);
  off();
  parent.register('a', second);
  expect([child.get('a'), child.entries().map((e) => e.value)]).toEqual([second, [second]]);
  expect(child.get('a')).toBe(second);
  expect(child.entries()[0]!.value).toBe(second);
  await Promise.resolve();
  await Promise.resolve();
  expect(child.get('a')).toBe(second);
  expect(child.entries()[0]!.value).toBe(second);
});

it('keeps a taken-over id at its hold\'s place, not at a place its own earlier registration left reserved', async () => {
  const parent = make();
  const child = make(parent);
  parent.register('x', 'p')();
  child.register('y', 'c');
  const releaseOwn = child.register('x', 'c');
  const releaseParent = parent.register('x', 'p');
  releaseOwn();
  child.register('x', 'p');
  const before = child.entries().map((e) => e.key);
  releaseParent();
  const taken = child.entries().map((e) => e.key);
  await Promise.resolve();
  await Promise.resolve();
  const kept = child.entries().map((e) => e.key);
  child.register('z', 'c');
  expect([before, taken, kept]).toEqual([['x', 'y'], ['x', 'y'], ['x', 'y']]);
  expect(child.entries().map((e) => e.key)).toEqual(['x', 'y', 'z']);
});

describe('a hold through a parent released and registered again', () => {
  const setup = (kit: boolean) => {
    const made = make();
    const parent = kit ? made : foreign(made);
    const child = make(parent);
    const offOwn = child.register('x', 'v');
    parent.register('y', 'p');
    parent.register('x', 'v');
    offOwn();
    const offHold = child.register('x', 'v');
    return { child, offHold };
  };

  it.each([['a kit parent', true], ['a foreign parent', false]])('keeps its place in one tick through %s', async (_, kit) => {
    const { child, offHold } = setup(kit);
    await Promise.resolve();
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
    offHold();
    expect(child.entries().map((e) => e.key)).toEqual(['y', 'x']);
    child.register('x', 'v');
    expect(child.entries().map((e) => e.key)).toEqual(['x', 'y']);
    expect(child.own.has('x')).toBe(false);
  });

  it.each([['a kit parent', true], ['a foreign parent', false]])('takes the parent\'s place when registered a tick later through %s', async (_, kit) => {
    const { child, offHold } = setup(kit);
    await Promise.resolve();
    offHold();
    await Promise.resolve();
    child.register('x', 'v');
    expect(child.entries().map((e) => e.key)).toEqual(['y', 'x']);
  });
});

describe('a child\'s own ids, read by parent listeners before and after the child\'s', () => {
  const setup = () => {
    const parent = make();
    const child = make(parent);
    const seen: unknown[][] = [];
    const look = (who: string) => () => {
      seen.push([who, child.get('x'), child.own.has('x'), child.own.get('x'), child.own.entries().map((e) => e.key)]);
    };
    const off = parent.register('x', 'v');
    parent.subscribe(look('early'));
    child.register('x', 'v');
    parent.subscribe(look('late'));
    return { parent, child, off, seen };
  };

  it('agree when the parent drops the id', () => {
    const { off, seen } = setup();
    off();
    expect(seen).toEqual([['early', 'v', true, 'v', ['x']], ['late', 'v', true, 'v', ['x']]]);
  });

  it('agree when the parent drops the id and registers it again in the tick', () => {
    const { parent, off, seen } = setup();
    off();
    parent.register('x', 'v');
    expect(seen).toEqual([
      ['early', 'v', true, 'v', ['x']], ['late', 'v', true, 'v', ['x']],
      ['early', 'v', false, undefined, []], ['late', 'v', false, undefined, []],
    ]);
  });

  it('agree when the parent replaces the value', () => {
    const { parent, seen } = setup();
    parent.register('x', 'w', { replace: true });
    expect(seen).toEqual([['early', 'w', false, undefined, []], ['late', 'w', false, undefined, []]]);
  });

  it('are heard of with one notification when the child copies a value the parent dropped', () => {
    const { child, off } = setup();
    const versions: number[] = [];
    child.own.subscribe(() => { versions.push(child.own.getVersion()); });
    off();
    expect(versions).toHaveLength(1);
    expect(versions[0]).toBe(child.own.getVersion());
  });
});

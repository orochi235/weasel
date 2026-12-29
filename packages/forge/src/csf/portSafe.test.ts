import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { isPortSafe, portSafePart, sentPart, unmarked, withUnsent } from './portSafe';

class Color {
  r = 1;
  hex() {
    return '#010000';
  }
}

it('restores the surviving dated list entry after a port clone', () => {
  const removed = { date: new Date(0), onClick: () => 'removed' };
  const kept = { date: new Date(1), onClick: () => 'kept' };
  const sent = structuredClone(sentPart([removed, kept])?.value) as unknown[];
  expect(withUnsent(sent.slice(1), [removed, kept])).toEqual([kept]);
});

describe('isPortSafe', () => {
  it('takes an array or a plain object made in another realm', async () => {
    const { runInNewContext } = await import('node:vm');
    const [list, record] = runInNewContext('[[1, 2], { a: 1 }]') as [unknown[], object];
    expect(isPortSafe(list)).toBe(true);
    expect(isPortSafe(record)).toBe(true);
    class Items extends Array {}
    expect(isPortSafe(Items.from([1]))).toBe(false);
  });

  it('refuses a value cloned whole that carries a field of its own, which a clone drops', () => {
    expect(isPortSafe(new Date(0))).toBe(true);
    for (const collection of [new Map([['alice', 1]]), new Set([1])]) {
      expect(isPortSafe(collection)).toBe(true);
      expect(isPortSafe(Object.assign(collection, { label: 'Scores' }))).toBe(false);
    }
    expect(isPortSafe(new Float32Array([1, 2]))).toBe(true);
    expect(isPortSafe(/a/g)).toBe(true);
    expect(isPortSafe(Object.assign(new Date(0), { label: 'epoch' }))).toBe(false);
    expect(isPortSafe(Object.assign(new Float32Array([1]), { meta: 1 }))).toBe(false);
    expect(isPortSafe(Object.assign(new ArrayBuffer(1), { meta: 1 }))).toBe(false);
    const sticky = /a/g;
    sticky.exec('aa');
    expect(isPortSafe(sticky)).toBe(false);
    const labeled = Object.assign(new Date(0), { label: 'epoch' });
    expect(portSafePart(labeled)).toBeNull();
    expect(withUnsent(null, labeled)).toBeNull();
  });

  it('accepts primitives and null', () => {
    for (const value of ['s', 0, Number.NaN, true, 1n, undefined, null]) expect(isPortSafe(value)).toBe(true);
  });

  it('accepts arrays and plain objects of safe members, including a null prototype', () => {
    expect(isPortSafe([1, 'a', [null]])).toBe(true);
    expect(isPortSafe({ a: 1, b: { c: [true] } })).toBe(true);
    expect(isPortSafe(Object.assign(Object.create(null), { a: 1 }))).toBe(true);
  });

  it('accepts the built-ins a port clones faithfully', () => {
    expect(isPortSafe(new Date(0))).toBe(true);
    expect(isPortSafe(/x/g)).toBe(true);
    expect(isPortSafe(new ArrayBuffer(4))).toBe(true);
    expect(isPortSafe(new Uint8Array(4))).toBe(true);
    expect(isPortSafe(new Map([['k', { v: 1 }]]))).toBe(true);
    expect(isPortSafe(new Set([1, [2]]))).toBe(true);
  });

  it('rejects functions, symbols, React elements and class instances', () => {
    expect(isPortSafe(() => 1)).toBe(false);
    expect(isPortSafe(Symbol('s'))).toBe(false);
    expect(isPortSafe(createElement('b'))).toBe(false);
    expect(isPortSafe(new Color())).toBe(false);
  });

  it('rejects an unsafe value anywhere inside a container', () => {
    expect(isPortSafe([new Color()])).toBe(false);
    expect(isPortSafe({ a: { b: () => 1 } })).toBe(false);
    expect(isPortSafe(new Map([['k', new Color()]]))).toBe(false);
    expect(isPortSafe(new Map([[new Color(), 1]]))).toBe(false);
    expect(isPortSafe(new Set([() => 1]))).toBe(false);
  });

  it('rejects subclasses of the built-ins, which a clone turns back into the base class', () => {
    class Registry extends Map {}
    class Stops extends Array {}
    const registry = new Registry();
    registry.set(1, 2);
    expect(isPortSafe(registry)).toBe(false);
    const stops = new Stops();
    stops.push(1);
    expect(isPortSafe(stops)).toBe(false);
  });

  it('rejects own properties a clone drops', () => {
    const hidden = { a: 1 };
    Object.defineProperty(hidden, 'b', { value: 2, enumerable: false });
    expect(isPortSafe(hidden)).toBe(false);
    expect(isPortSafe({ a: 1, [Symbol('s')]: 2 })).toBe(false);
    expect(isPortSafe(Object.assign([1], { [Symbol('s')]: 2 }))).toBe(false);
  });

  it('rejects a value whose walk throws instead of throwing', () => {
    const value = {
      get x() {
        throw new Error('boom');
      },
    };
    expect(isPortSafe(value)).toBe(false);
  });

  it('terminates on a cycle', () => {
    const a: Record<string, unknown> = { n: 1 };
    a.self = a;
    expect(isPortSafe(a)).toBe(true);
    a.fn = () => 1;
    expect(isPortSafe(a)).toBe(false);
  });
});

describe('portSafePart', () => {
  const cancel = () => {};

  it('keeps a port-safe value whole', () => {
    const value = { a: [1, { b: 'c' }] };
    expect(portSafePart(value)).toEqual({ value });
  });

  it('drops the fields of a plain object that cannot cross, recursively', () => {
    expect(portSafePart({ done: 1, cancel, nested: { n: 2, fn: cancel }, icon: createElement('b') })).toEqual({
      value: { done: 1, nested: { n: 2 } },
    });
  });

  it('holds null where an array member cannot cross, so positions survive', () => {
    expect(portSafePart([{ id: 'a', render: cancel }, cancel, 3])).toEqual({ value: [{ id: 'a' }, null, 3] });
  });

  it('has no part for a function, an element, a class instance, or an object with keys a clone drops', () => {
    expect(portSafePart(cancel)).toBeNull();
    expect(portSafePart(createElement('b'))).toBeNull();
    expect(portSafePart(new Color())).toBeNull();
    expect(portSafePart({ a: 1, [Symbol('s')]: cancel })).toBeNull();
    expect(portSafePart(new Map([['k', cancel]]))).toBeNull();
  });

  it('has no part for a Proxy, which a port refuses, and keeps the rest of an object holding one', () => {
    const store = new Proxy({ count: 1 }, {});
    expect(isPortSafe(store)).toBe(false);
    expect(isPortSafe({ store })).toBe(false);
    expect(portSafePart(store)).toBeNull();
    expect(portSafePart({ store, label: 'x' })).toEqual({ value: { label: 'x' } });
  });

  it('terminates on a cycle through an unsafe value', () => {
    const a: Record<string, unknown> = { n: 1, cancel };
    a.self = a;
    expect(portSafePart(a)).toEqual({ value: { n: 1 } });
  });
});

describe('withUnsent', () => {
  const cancel = () => {};
  const render = () => null;

  it('puts back the fields the part dropped, taking every sent field as sent', () => {
    const original = { done: 1, cancel, nested: { n: 2, fn: cancel } };
    expect(withUnsent({ done: 5, nested: { n: 9 } }, original)).toEqual({ done: 5, cancel, nested: { n: 9, fn: cancel } });
  });

  it('marks a list entry that left something behind with where its original is', () => {
    const original = { rows: [{ id: 'a', render }, cancel, { id: 'whole' }] };
    expect(sentPart(original)).toEqual({
      value: { rows: [{ id: 'a', $unsent: ['rows', '0'] }, { $unsent: { omitted: ['rows', '1'] } }, { id: 'whole' }] },
    });
    expect(unmarked(sentPart(original)?.value)).toEqual({ rows: [{ id: 'a' }, null, { id: 'whole' }] });
  });

  it('gives an unmarked entry nothing, and one whose original is gone only what was sent', () => {
    const original = [{ id: 'a', render }, cancel];
    expect(withUnsent([{ id: 'a' }, null, { id: 'b', $unsent: ['7'] }, { $unsent: { omitted: ['7'] } }], original)).toEqual([{ id: 'a' }, null, { id: 'b' }, null]);
  });

  it('keeps an empty split record distinct from an omitted row', () => {
    const original = [{ cancel }, cancel];
    const sent = sentPart(original)?.value;
    expect(unmarked(sent)).toEqual([{}, null]);
    expect(withUnsent(sent, original)).toEqual(original);
    expect(withUnsent([{ $unsent: ['1'] }], original)).toEqual([cancel]);
  });

  it('takes a key of the arg’s own spelled like the mark as data', () => {
    const original = { $unsent: ['0'], rows: [{ $unsent: ['rows', '0'], $$unsent: 1 }, { $unsent: 'x', cancel }] };
    expect(withUnsent(structuredClone(sentPart(original)?.value), original)).toEqual(original);
    const whole = { $unsent: ['0'] };
    expect(withUnsent(structuredClone(sentPart(whole)?.value), whole)).toEqual(whole);
  });

  it('preserves sharing through escaped keys, records, and collections', () => {
    const shared = { value: 1 };
    const flagged = { $unsent: 'data', shared };
    const original = { flagged, direct: shared, map: new Map([[shared, flagged]]), set: new Set([shared]), cancel };
    const sent = structuredClone(sentPart(original)?.value) as typeof original;
    expect(sent.flagged.shared).toBe(sent.direct);
    expect(sent.map.get(sent.direct)).toBe(sent.flagged);
    const restored = withUnsent(sent, original) as typeof original;
    expect(restored.flagged.$unsent).toBe('data');
    expect(restored.flagged.shared).toBe(restored.direct);
    expect(restored.map.get(restored.direct)).toBe(restored.flagged);
    expect(restored.set.has(restored.direct)).toBe(true);
  });

  it('restores an object two places share as one object, until an edit makes them two', () => {
    const shared = { n: 1, cancel };
    const original = { left: shared, right: shared, rows: [shared] };
    const sent = structuredClone(sentPart(original)?.value) as typeof original;
    const back = withUnsent(sent, original) as typeof original;
    expect(back).toEqual(original);
    expect(back.left).toBe(back.right);
    expect(back.rows[0]).toBe(back.left);
    const edited = withUnsent({ ...sent, left: { ...sent.left, n: 2 } }, original) as typeof original;
    expect(edited.left).toEqual({ n: 2, cancel });
    expect(edited.right).toEqual(shared);
  });

  it('leaves out a port-safe field the sent value no longer has', () => {
    expect(withUnsent({}, { done: 1, cancel })).toEqual({ cancel });
  });

  it('returns the sent value when the original was port-safe or the shapes differ', () => {
    expect(withUnsent({ a: 2 }, { a: 1 })).toEqual({ a: 2 });
    expect(withUnsent('text', { a: 1, cancel })).toBe('text');
    expect(withUnsent([1], { cancel })).toEqual([1]);
  });

  it('keeps each row’s callback through a move, an edit to match its neighbor, an append, and a deletion', () => {
    const [a, b] = [{ label: 'A', onClick: () => 'a' }, { label: 'B', onClick: () => 'b' }];
    const original = [a, b];
    const [sentA, sentB] = structuredClone(sentPart(original)?.value) as [typeof a, typeof b];
    expect(withUnsent([sentB, { ...sentA, label: 'A2' }], original)).toEqual([b, { ...a, label: 'A2' }]);
    expect(withUnsent([{ ...sentA, label: 'B' }, sentB], original)).toEqual([{ ...a, label: 'B' }, b]);
    expect(withUnsent([sentA, sentB, { label: 'B' }], original)).toEqual([a, b, { label: 'B' }]);
    expect(withUnsent([{ ...sentB, label: 'B2' }], original)).toEqual([{ ...b, label: 'B2' }]);
    const twins = [{ label: 'Edit', onClick: a.onClick }, { label: 'Edit', onClick: b.onClick }];
    expect(withUnsent([...(sentPart(twins)?.value as object[]), { label: 'Edit' }], twins)).toEqual([...twins, { label: 'Edit' }]);
  });

  it('round-trips a part back to the original', () => {
    const original = { status: 'running', done: 0, failures: [{ index: 3 }], start: cancel, cancel };
    const part = sentPart(original);
    expect(withUnsent(structuredClone(part?.value), original)).toEqual(original);
  });
});

it('restores ancestor links to the edited records and keeps named array properties', () => {
  const original = { label: 'old', children: Object.assign([{}], { label: 'rows' }) };
  const child = { parent: original, cancel: () => {} };
  original.children[0] = child;
  const part = structuredClone(sentPart(original)?.value) as typeof original;
  expect(part.children.label).toBe('rows');
  part.label = 'new';
  const restored = withUnsent(part, original) as typeof original;
  expect(restored.children[0]).toMatchObject({ cancel: child.cancel });
  expect((restored.children[0] as typeof child).parent).toBe(restored);
  expect(restored.children.label).toBe('rows');
});

it('accepts foreign-realm built-ins and rejects their subclasses', async () => {
  const { runInNewContext } = await import('node:vm');
  const expressions = [
    ['Date', '1'],
    ['Map', '[["one", 1]]'],
    ['Set', '[1]'],
    ['RegExp', '"a", "g"'],
    ['ArrayBuffer', '8'],
    ['DataView', 'new ArrayBuffer(8)'],
    ['Uint8Array', '[1, 2]'],
  ];
  for (const [name, args] of expressions) {
    expect(isPortSafe(runInNewContext(`new ${name}(${args})`))).toBe(true);
    expect(isPortSafe(runInNewContext(`new (class extends ${name} {})(${args})`))).toBe(false);
  }
});


it('redirects omitted collections to rebuilt roots and rows', () => {
  const callback = () => {};
  const links = new Map<unknown, unknown>();
  const nested = new Set<unknown>();
  const row = { label: 'old row', callback, links };
  const original = { label: 'old root', callback, rows: [row], links };
  links.set('owner', original).set(row, nested);
  nested.add(row).add(links);
  const sent = structuredClone(sentPart(original)?.value) as typeof original;
  sent.label = 'new root';
  const sentRow = sent.rows[0]!;
  sentRow.label = 'new row';
  const restored = withUnsent(sent, original) as typeof original;
  const restoredRow = restored.rows[0]!;
  expect(restored.links.get('owner')).toBe(restored);
  expect(restoredRow.links).toBe(restored.links);
  expect(restored.links.get(restoredRow)).toEqual(new Set([restoredRow, restored.links]));
  expect(restored.links.get(restoredRow)).not.toBe(nested);
});

it('resolves a moved row’s omitted peer after the peer is rebuilt', () => {
  const callback = () => {};
  const a = { label: 'A', callback, peer: {} };
  const b = { label: 'B', callback, peer: a };
  a.peer = b;
  const original = [a, b];
  const sent = structuredClone(sentPart(original)?.value) as [typeof a, typeof b];
  sent[0].label = 'edited A';
  const [rebuiltB, rebuiltA] = withUnsent([sent[1], sent[0]], original) as [typeof b, typeof a];
  expect(rebuiltB.peer).toBe(rebuiltA);
  expect(rebuiltA.peer).toBe(rebuiltB);
});

/**
 * Property tests of a bar's reorder helpers: `movedOrder` writes one container's list as a move of one key,
 * `childKeysAt` finds the group at a path and nothing else, its keys including `Object.prototype`'s names, and
 * `orderUnits` puts every container's units in order, however deep, each run kept whole between its dividers.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { resolveOrder, type PrefGroup } from '@weasel-js/prefs';
import { moveItems } from '@weasel-js/ui-input';
import { key, prefGroup, runs, segment as seg, tally, timeoutFor } from '../../../pbt.fixture';
import { childKeysAt, movedOrder, orderUnits, type Orderable } from './barOrder';

const RUNS = 300;

const group = prefGroup();

/** Every path to a group in `g`, `''` for `g` itself. */
function groupPaths(g: PrefGroup, at = ''): string[] {
  return [at, ...Object.keys(g.children).flatMap((k) => {
    const c = g.children[k]!;
    return 'kind' in c ? [] : groupPaths(c as PrefGroup, at === '' ? k : `${at}.${k}`);
  })];
}

describe('childKeysAt', () => {
  it('answers a group’s own keys at its path, and undefined at any other', async () => {
    const t = tally();
    await fc.assert(fc.property(group, fc.array(seg, { maxLength: 3 }), (g, segs) => {
      const real = groupPaths(g);
      for (const p of real) {
        let at: PrefGroup = g;
        for (const s of p === '' ? [] : p.split('.')) at = at.children[s] as PrefGroup;
        expect(childKeysAt(g, p)).toEqual(Object.keys(at.children));
        if (p !== '') t.count('nested');
      }
      const path = segs.join('.');
      if (!real.includes(path)) {
        expect(childKeysAt(g, path)).toBeUndefined();
        if (segs.some((s) => s in Object.prototype)) t.count('inherited name');
      }
    }), runs(RUNS));
    t.atLeast('nested', 30);
    t.atLeast('inherited name', 20);
  }, timeoutFor(RUNS, 2));
});

describe('movedOrder', () => {
  it('sets the container’s list to the move, or hands back the order for an index out of range', async () => {
    const t = tally();
    await fc.assert(fc.property(fc.uniqueArray(key, { maxLength: 6 }), key, fc.oneof({ arbitrary: fc.nat(5), weight: 4 }, fc.integer({ min: -2, max: 8 })), fc.oneof({ arbitrary: fc.nat(6), weight: 4 }, fc.integer({ min: -2, max: 8 })), fc.oneof({ arbitrary: fc.constant(0), weight: 5 }, fc.constant(0.5)), (keys, container, from, to, frac) => {
      const order = { other: ['x'] };
      const f = from + (frac === 0.5 ? 0.5 : 0);
      const out = movedOrder(order, container, keys, f, to);
      const ok = Number.isInteger(f) && f >= 0 && f < keys.length && to >= 0 && to <= keys.length;
      if (!ok) { expect(out).toBe(order); t.count('refused'); return; }
      t.count('moved');
      expect(Object.hasOwn(out, container)).toBe(true);
      expect(out[container]).toEqual(moveItems(keys, [f], to));
      if (container !== 'other') expect(out.other).toEqual(['x']);
      expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    }), runs(RUNS));
    t.atLeast('refused', 30);
    t.atLeast('moved', 30);
  }, timeoutFor(RUNS, 1));
});

type Entry = Orderable & { name: string };

/** `g`'s line as a schema's bar draws it, a divider on each side of a nested group, each container's keys as `keysAt`
 *  lists them. */
function lineOf(g: PrefGroup, keysAt: (path: string, keys: string[]) => readonly string[], at = ''): Entry[] {
  return keysAt(at, Object.keys(g.children)).flatMap((k): Entry[] => {
    const child = g.children[k]!;
    const path = at === '' ? k : `${at}.${k}`;
    if ('kind' in child) return [{ name: path, at: { in: at, unit: k } }];
    return [{ name: `${path} before`, of: path }, ...lineOf(child as PrefGroup, keysAt, path), { name: `${path} after`, of: path }];
  });
}

describe('orderUnits', () => {
  it('draws every container’s units in its resolved order, nested runs whole between their dividers', async () => {
    const t = tally();
    await fc.assert(fc.property(group, fc.array(fc.nat(99), { minLength: 1, maxLength: 60 }), (g, picks) => {
      let at = 0;
      const pick = (): number => picks[at++ % picks.length]!;
      const order = Object.fromEntries(groupPaths(g).flatMap((path): [string, string[]][] => {
        const keys = childKeysAt(g, path)!;
        const ranked = keys.map((k) => ({ k, rank: pick() })).sort((a, b) => a.rank - b.rank).map(({ k }) => k);
        return pick() < 20 ? [] : [[path, ranked.filter(() => pick() < 80)]];
      }));
      const stored = (path: string): string[] | undefined => (Object.hasOwn(order, path) ? order[path] : undefined);
      const line = lineOf(g, (_, keys) => keys);
      const wanted = lineOf(g, (path, keys) => resolveOrder(keys, stored(path), 'schema'));
      const names = (entries: readonly Entry[]) => entries.map((e) => e.name);
      expect(names(orderUnits(line, order, () => undefined))).toEqual(names(wanted));
      expect(names(orderUnits(line, order, (path) => {
        const keys = childKeysAt(g, path);
        return keys && resolveOrder(keys, stored(path), 'schema');
      }))).toEqual(names(wanted));
      if (names(wanted).join() !== names(line).join() && line.some((e) => e.of?.includes('.'))) t.count('nested move');
    }), runs(RUNS));
    t.atLeast('nested move', 15);
  }, timeoutFor(RUNS, 3));

  it('keeps a divider the caller placed by hand where it is, at the top level and inside a run', () => {
    const unit = (path: string, unit: string): Entry => ({ name: unit, at: { in: path, unit } });
    const line = [unit('', 'a'), { name: '|' }, unit('g', 'p'), { name: '/' }, unit('g', 'q')];
    expect(orderUnits(line, { '': ['g', 'a'], g: ['q', 'p'] }, () => undefined).map((e) => e.name).join('')).toBe('q/p|a');
  });
});

describe('childKeysAt, shrunk', () => {
  it('finds no group under a name every object inherits', () => {
    expect(childKeysAt({ children: {} } as PrefGroup, 'constructor')).toBeUndefined();
  });
});

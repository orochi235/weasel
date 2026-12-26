/**
 * Property tests of auto config: `resolveAutoConfig` against a brute-force evaluation of resolvers that read each
 * other in any order, a cycle among them named rather than run, and `applyConfigWrite` against a plain model of
 * the unpinned set.
 */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { own, runs, tally, timeoutFor } from '../pbt.fixture';
import { AUTO } from './auto';
import { resolveAutoConfig } from './autoConfig';
import { f } from './builder';
import { applyConfigWrite } from './configWrite';
import { configValueAt } from './path';
import { resolveConfigSchema } from './resolve';

const RUNS = 300;
const KEYS = ['a', 'b', 'c', 'd', '__proto__', 'constructor'] as const;

/** How a resolver reads the config: a key at a time, or the whole of it first, by a spread or a clone. */
type ReadMode = 'get' | 'in' | 'spread' | 'clone';

interface LeafPlan {
  key: string;
  pinned: number;
  auto: boolean;
  /** The keys its resolver sums, or null for a leaf auto with no resolver. */
  reads: readonly string[] | null;
  mode: ReadMode;
}

const plan = fc
  .tuple(
    ...KEYS.map((key) =>
      fc.record({
        key: fc.constant(key),
        pinned: fc.integer({ min: 0, max: 9 }),
        auto: fc.constantFrom(true, true, false),
        reads: fc.option(fc.subarray([...KEYS], { maxLength: 4 }), { nil: null, freq: 4 }),
        mode: fc.constantFrom<ReadMode>('get', 'get', 'in', 'spread', 'clone'),
      }),
    ),
  )
  // Declared in any order: no answer may depend on it.
  .chain((leaves) => fc.shuffledSubarray(leaves, { minLength: leaves.length })) as fc.Arbitrary<
  LeafPlan[]
>;

/** `c[k]` as a resolver reads it, which forces an unpinned `k` first; 0 for one `c` holds nothing at. */
const read = (c: Record<string, unknown>, k: string): number => {
  const v = c[k];
  return Object.hasOwn(c, k) ? ((v as number | undefined) ?? 0) : 0;
};

/** The config as `mode` has a resolver see it: whole, after a spread or a clone, which read every value in it. */
const seen = (c: Record<string, unknown>, mode: ReadMode): Record<string, unknown> =>
  mode === 'spread' ? { ...c } : mode === 'clone' ? structuredClone(c) : c;

/** `c[k]` read as `mode` reads it; `in` asks presence first, which forces nothing. */
const readAs = (c: Record<string, unknown>, k: string, mode: ReadMode): number =>
  mode === 'in' && !(k in c) ? 0 : read(c, k);

/** What each leaf comes to, or the cycle that stops it, worked out from the plan alone. A resolver reading its own key
 *  finds nothing there, which is no cycle. */
function expected(leaves: readonly LeafPlan[]): Map<string, number | undefined> | 'cycle' {
  const by = new Map(leaves.map((l) => [l.key, l]));
  const out = new Map<string, number | undefined>();
  const visiting = new Set<string>();
  const value = (k: string): number | undefined => {
    const l = by.get(k);
    if (!l) return undefined;
    if (!l.auto) return l.pinned;
    if (l.reads === null) return undefined;
    if (out.has(k)) return out.get(k);
    if (visiting.has(k)) throw new Error('cycle');
    visiting.add(k);
    // A spread or a clone reads every auto leaf with a resolver but its own, whatever it goes on to sum.
    if (l.mode === 'spread' || l.mode === 'clone')
      for (const o of leaves) if (o.key !== k && o.auto && o.reads !== null) value(o.key);
    const v = 1 + l.reads.reduce((sum, d) => sum + (d === k ? 0 : (value(d) ?? 0)), 0);
    visiting.delete(k);
    out.set(k, v);
    return v;
  };
  try {
    for (const l of leaves) out.set(l.key, value(l.key));
  } catch {
    return 'cycle';
  }
  return out;
}

describe('resolveAutoConfig', () => {
  it(
    'gives each unpinned leaf what its resolver makes of the others, whatever order they read in',
    async () => {
      const t = tally();
      await fc.assert(
        fc.property(plan, (leaves) => {
          const schema = f.schema(
            own(
              leaves.map((l) => {
                const node = f.number(l.pinned);
                const reads = l.reads;
                return [
                  l.key,
                  reads === null
                    ? node.auto()
                    : node.auto((c) => {
                        const whole = seen(c, l.mode);
                        return 1 + reads.reduce((sum, d) => sum + readAs(whole, d, l.mode), 0);
                      }),
                ] as const;
              }),
            ),
          );
          const resolved = resolveConfigSchema(schema);
          const config = schema.defaults();
          const autoPaths = new Set(leaves.filter((l) => l.auto).map((l) => l.key));
          const want = expected(leaves);
          if (want === 'cycle') {
            t.count('cycle');
            expect(() => resolveAutoConfig(resolved, config, autoPaths)).toThrow(/cycle/);
            return;
          }
          const out = resolveAutoConfig(resolved, config, autoPaths) as Record<string, unknown>;
          expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
          for (const l of leaves) {
            const v = want.get(l.key);
            if (v === undefined) {
              t.count('dropped');
              expect(Object.hasOwn(out, l.key)).toBe(false);
            } else {
              t.count(l.auto ? 'resolved' : 'pinned');
              expect(configValueAt(out, l.key)).toBe(v);
            }
          }
          if (leaves.some((l) => l.auto && l.reads?.some((d) => autoPaths.has(d))))
            t.count('read another auto leaf');
          if (leaves.some((l) => l.auto && l.reads?.includes(l.key))) t.count('read itself');
        }),
        runs(RUNS),
      );
      for (const what of [
        'cycle',
        'dropped',
        'resolved',
        'pinned',
        'read another auto leaf',
        'read itself',
      ])
        t.atLeast(what, 30);
    },
    timeoutFor(RUNS, 5),
  );
});

describe('resolveAutoConfig, nested', () => {
  it(
    'hands a resolver a nested auto value however it reads the group, whether or not the config holds it',
    async () => {
      await fc.assert(
        fc.property(
          fc.boolean(),
          fc.boolean(),
          fc.constantFrom<ReadMode>('get', 'in', 'spread', 'clone'),
          (countFirst, held, mode) => {
            const count = f.number(0).auto((c) => {
              const whole = seen(c, mode);
              if (mode === 'in' && !('g' in whole)) return -1;
              const g = whole.g as { x?: number; z?: number } | undefined;
              return (g?.x ?? 0) + (g?.z ?? 0);
            });
            const g = f.group({ x: f.number(0).auto(() => 8), z: f.number(1) });
            const resolved = resolveConfigSchema(
              f.schema(countFirst ? { count, g } : { g, count }),
            );
            const config = held ? { g: { z: 1 } } : {};
            const out = resolveAutoConfig(resolved, config, new Set(['count', 'g.x']));
            expect(out).toEqual({ count: held ? 9 : 8, g: held ? { z: 1, x: 8 } : { x: 8 } });
          },
        ),
        runs(RUNS),
      );
    },
    timeoutFor(RUNS, 2),
  );
});

describe('applyConfigWrite', () => {
  it(
    'unpins a leaf that can be auto written auto, pins one written a value or written into, writing nothing for auto',
    async () => {
      const schema = resolveConfigSchema(
        f.schema({
          a: f.number(0).auto(),
          b: f.number(0),
          g: f.group({ c: f.number(0).auto() }),
          o: f.object({ x: f.number(0), y: f.number(0) }).auto(),
        }),
        [],
      );
      const canAuto = new Set(['a', 'g.c', 'o']);
      const writes = fc.array(
        fc.tuple(
          fc.constantFrom('a', 'b', 'g.c', 'o', 'o.x'),
          fc.oneof(fc.integer({ min: 0, max: 3 }), fc.constant(AUTO)),
        ),
        { maxLength: 12 },
      );
      await fc.assert(
        fc.property(writes, (list) => {
          let config: Record<string, unknown> = { a: 0, b: 0, g: { c: 0 }, o: { x: 0, y: 0 } };
          let autoPaths: readonly string[] = [];
          const model = new Map<string, number>([
            ['a', 0],
            ['b', 0],
            ['g.c', 0],
            ['o.x', 0],
            ['o.y', 0],
          ]);
          const unpinned = new Set<string>();
          for (const [path, n] of list) {
            // The object is written whole, a record of its fields.
            const value = path === 'o' && n !== AUTO ? { x: n, y: n } : n;
            ({ config, autoPaths } = applyConfigWrite(schema, config, autoPaths, path, value));
            if (n === AUTO) {
              if (canAuto.has(path)) unpinned.add(path);
            } else {
              unpinned.delete(path);
              if (path === 'o.x') unpinned.delete('o');
              if (path === 'o') {
                model.set('o.x', n);
                model.set('o.y', n);
              } else model.set(path, n);
            }
            expect(new Set(autoPaths)).toEqual(unpinned);
            expect(autoPaths.length).toBe(unpinned.size);
            for (const [p, v] of model) expect(configValueAt(config, p)).toBe(v);
          }
        }),
        runs(RUNS),
      );
    },
    timeoutFor(RUNS, 2),
  );
});

/** A field of a written record: left out, a value, or `AUTO`. */
const field = fc.oneof(fc.constant(undefined), fc.integer({ min: 0, max: 3 }), fc.constant(AUTO));
/** An entry of a written list. */
const entry = fc.oneof(fc.integer({ min: 0, max: 3 }), fc.constant(AUTO));
const recordOf = (keys: readonly string[]) =>
  fc.tuple(...keys.map(() => field)).map((values) => {
    const out: Record<string, unknown> = {};
    keys.forEach((k, i) => {
      if (values[i] !== undefined) out[k] = values[i];
    });
    return out;
  });

/** Whether a written record or list holds nothing but sentinels, which writes nothing. */
const onlySentinels = (v: Record<string, unknown> | unknown[]): boolean => {
  const values = Array.isArray(v) ? v : Object.values(v);
  return values.length > 0 && values.every((x) => x === AUTO);
};

/** `held` written over by `written`, each `AUTO` in it reading as what `held` has there, or left out. */
const overRecord = (
  held: Record<string, unknown> | undefined,
  written: Record<string, unknown>,
) => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(written)) {
    if (v !== AUTO) out[k] = v;
    else if (held && Object.hasOwn(held, k)) out[k] = held[k];
  }
  return out;
};

describe('applyConfigWrite, compound values', () => {
  it(
    'treats an ignored sentinel, nested, listed or absent, as the value not mentioning it',
    async () => {
      const schema = resolveConfigSchema(
        f.schema({
          a: f.number(0).auto(),
          b: f.number(0),
          g: f.group({ c: f.number(0).auto(), d: f.number(0) }),
          o: f.object({ x: f.number(0), y: f.number(0) }).auto(() => ({ x: 7, y: 8 })),
          l: f.list([0, 0], f.number(0)),
        }),
        [],
      );
      const canAuto = new Set(['a', 'g.c', 'o']);
      const write = fc.oneof(
        fc.tuple(fc.constantFrom('a', 'b', 'g.c', 'g.d', 'o.x', 'o.y'), entry),
        fc.tuple(fc.constant('g'), recordOf(['c', 'd'])),
        fc.tuple(fc.constant('o'), fc.oneof(recordOf(['x', 'y']), fc.constant(AUTO))),
        fc.tuple(fc.constant('l'), fc.array(entry, { maxLength: 3 })),
      );
      const t = tally();
      await fc.assert(
        fc.property(fc.array(write, { maxLength: 10 }), (list) => {
          // `g.d` starts absent, so an ignored sentinel there must not bring it in as `undefined`.
          let config: Record<string, unknown> = {
            a: 0,
            b: 0,
            g: { c: 0 },
            o: { x: 0, y: 0 },
            l: [0, 0],
          };
          let autoPaths: readonly string[] = [];
          // Built apart rather than cloned: a clone's records can come from another realm, which a strict match tells.
          const model: {
            a: number;
            b: number;
            g: Record<string, unknown>;
            o: Record<string, unknown>;
            l: unknown[];
          } = { a: 0, b: 0, g: { c: 0 }, o: { x: 0, y: 0 }, l: [0, 0] };
          const unpinned = new Set<string>();
          for (const [path, value] of list) {
            ({ config, autoPaths } = applyConfigWrite(schema, config, autoPaths, path, value));
            if (value === AUTO) {
              if (canAuto.has(path)) unpinned.add(path);
            } else if (path === 'g') {
              const v = value as Record<string, unknown>;
              if (onlySentinels(v)) {
                t.count('only sentinels');
                if (v.c === AUTO) unpinned.add('g.c');
              } else {
                if (v.d === AUTO && !Object.hasOwn(model.g, 'd')) t.count('absent');
                model.g = overRecord(model.g, v);
                if (v.c === AUTO) unpinned.add('g.c');
                else unpinned.delete('g.c');
              }
            } else if (path === 'o') {
              const v = value as Record<string, unknown>;
              if (!onlySentinels(v)) {
                const ignored = Object.values(v).includes(AUTO);
                if (ignored && unpinned.has('o')) t.count('nested');
                // An object written into only in part reads its other fields as it showed them while auto.
                const base = unpinned.has('o') && ignored ? { x: 7, y: 8 } : model.o;
                model.o = overRecord(base, v);
                unpinned.delete('o');
              }
            } else if (path === 'l') {
              const v = value as unknown[];
              if (!onlySentinels(v)) {
                if (v.includes(AUTO)) t.count('listed');
                model.l = v.flatMap((x, i) =>
                  x !== AUTO ? [x] : i < model.l.length ? [model.l[i]] : [],
                );
              }
            } else if (path === 'o.x' || path === 'o.y') {
              if (unpinned.has('o')) model.o = { x: 7, y: 8 };
              unpinned.delete('o');
              model.o = { ...model.o, [path.slice(2)]: value };
            } else if (path === 'g.c' || path === 'g.d') {
              model.g = { ...model.g, [path.slice(2)]: value };
              unpinned.delete(path);
            } else {
              (model as Record<string, unknown>)[path] = value;
              unpinned.delete(path);
            }
            expect(new Set(autoPaths)).toEqual(unpinned);
            expect(autoPaths.length).toBe(unpinned.size);
            expect(config).toStrictEqual(model);
          }
        }),
        runs(RUNS),
      );
      for (const what of ['only sentinels', 'absent', 'nested', 'listed']) t.atLeast(what, 5);
    },
    timeoutFor(RUNS, 3),
  );
});

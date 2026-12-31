/**
 * A chain of extension registries against a model of the rules `ExtensionRegistry` states, over random registrations,
 * releases, clears and ticks, some made by listeners in the middle of a notification: every registry answers as the
 * model does whenever anything can read it, its own ids included, its entries agree with `get`, one version never has two sets of entries,
 * and a subscriber always hears of the last version.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createExtensionRegistry, ExtensionConflictError, type OwnedExtensionRegistry } from './extensionRegistry';
import { runs, tally, timeoutFor } from '../pbt.fixture';

const RUNS = 400;
const LEVELS = 3;
const IDS = ['x', 'y'] as const;
type Id = (typeof IDS)[number];
type Op =
  | { op: 'register'; at: number; id: Id; value: string; replace: boolean }
  | { op: 'release'; nth: number }
  /** Ends every registration of `id` at one level, as a plugin reloading does before it registers again. */
  | { op: 'drop'; at: number; id: Id }
  | { op: 'clear'; at: number }
  | { op: 'tick' };

/** Registrations of one value: `leaning` while the registry below is what resolves it. */
interface Hold { value: string; count: number; leaning: boolean }

/** The rules, with a hold's end decided at the write that ends it. */
function createModel() {
  const holds = Array.from({ length: LEVELS }, () => new Map<Id, Hold>());
  const resolve = (at: number, id: Id): string | undefined => {
    if (at < 0) return undefined;
    const hold = holds[at]!.get(id);
    return hold && !hold.leaning ? hold.value : resolve(at - 1, id) ?? hold?.value;
  };
  const wrote = (): void => {
    holds.forEach((mine, at) => {
      for (const [id, hold] of mine) {
        const below = resolve(at - 1, id);
        if (hold.leaning && below !== undefined && below !== hold.value) mine.delete(id);
      }
    });
  };
  return {
    resolve,
    /** What a level answers for itself: a hold of its own, or one through the level below while that resolves nothing. */
    own(at: number, id: Id): string | undefined {
      const hold = holds[at]!.get(id);
      return hold && (!hold.leaning || resolve(at - 1, id) === undefined) ? hold.value : undefined;
    },
    register(at: number, id: Id, value: string): () => void {
      let hold = holds[at]!.get(id);
      if (hold?.value === value) hold.count++;
      else holds[at]!.set(id, hold = { value, count: 1, leaning: resolve(at, id) === value });
      wrote();
      return () => {
        if (--hold.count > 0 || holds[at]!.get(id) !== hold) return;
        holds[at]!.delete(id);
        wrote();
      };
    },
    clear(at: number): void { holds[at]!.clear(); wrote(); },
    /** A held id the registry below has gone without for a tick is the holder's own. */
    tick(): void {
      holds.forEach((mine, at) => { for (const [id, hold] of mine) if (resolve(at - 1, id) === undefined) hold.leaning = false; });
    },
  };
}

const id = fc.constantFrom<Id>('x', 'x', 'x', 'y');
const op: fc.Arbitrary<Op> = fc.oneof(
  { weight: 8, arbitrary: fc.record({ op: fc.constant('register' as const), at: fc.nat(LEVELS - 1), id, value: fc.constantFrom('a', 'b'), replace: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ op: fc.constant('release' as const), nth: fc.nat(20) }) },
  { weight: 4, arbitrary: fc.record({ op: fc.constant('drop' as const), at: fc.nat(LEVELS - 1), id }) },
  { weight: 1, arbitrary: fc.record({ op: fc.constant('clear' as const), at: fc.nat(LEVELS - 1) }) },
  { weight: 1, arbitrary: fc.constant({ op: 'tick' as const }) },
);

function createWorld(count: (what: string) => void) {
  const chain: OwnedExtensionRegistry<string>[] = [];
  for (let i = 0; i < LEVELS; i++) chain.push(createExtensionRegistry<string>({ kind: 'thing', parent: chain[i - 1] ?? null }));
  const model = createModel();
  interface Release { at: number; id: Id; real: () => void; model: () => void }
  let releases: Release[] = [];
  const entriesAt = chain.map(() => new Map<number, string>());

  const check = (): void => {
    chain.forEach((registry, at) => {
      const want = IDS.map((id) => model.resolve(at, id));
      expect(IDS.map((id) => registry.get(id))).toEqual(want);
      expect(IDS.map((id) => registry.has(id))).toEqual(want.map((v) => v !== undefined));
      const entries = registry.entries().map((e) => [e.key, e.value] as const);
      expect(new Map(entries)).toEqual(new Map(IDS.flatMap((id, i) => (want[i] === undefined ? [] : [[id, want[i]]]))));
      const listed = JSON.stringify(entries);
      const version = registry.getVersion();
      expect(entriesAt[at]!.get(version) ?? listed).toBe(listed);
      entriesAt[at]!.set(version, listed);
      const own = IDS.map((id) => model.own(at, id));
      expect(IDS.map((id) => registry.own.get(id))).toEqual(own);
      expect(IDS.map((id) => registry.own.has(id))).toEqual(own.map((v) => v !== undefined));
      expect(new Map(registry.own.entries().map((e) => [e.key, e.value] as const)))
        .toEqual(new Map(IDS.flatMap((id, i) => (own[i] === undefined ? [] : [[id, own[i]]]))));
    });
  };
  const run = (o: Op): void => {
    if (o.op === 'register') {
      const have = model.resolve(o.at, o.id);
      if (have !== undefined && have !== o.value && !o.replace) {
        count('conflict');
        expect(() => chain[o.at]!.register(o.id, o.value)).toThrow(ExtensionConflictError);
        return;
      }
      // The model first: the real call notifies listeners, which read and write both.
      const modeled = model.register(o.at, o.id, o.value);
      releases.push({ at: o.at, id: o.id, model: modeled, real: chain[o.at]!.register(o.id, o.value, { replace: o.replace }) });
    } else if (o.op === 'release') {
      const release = releases.splice(o.nth % Math.max(1, releases.length), 1)[0];
      release?.model();
      release?.real();
    } else if (o.op === 'drop') {
      const ending = releases.filter((r) => r.at === o.at && r.id === o.id);
      releases = releases.filter((r) => !ending.includes(r));
      for (const release of ending) {
        release.model();
        release.real();
      }
    } else if (o.op === 'clear') {
      model.clear(o.at);
      chain[o.at]!.clear();
    }
  };
  return { chain, model, check, run };
}

describe('a chain of extension registries', () => {
  it('answers by its rules at every read, inside notifications too', async () => {
    const t = tally();
    await fc.assert(fc.asyncProperty(
      fc.array(op, { minLength: 1, maxLength: 30 }), fc.array(op.filter((o) => o.op !== 'tick'), { maxLength: 6 }),
      fc.array(fc.nat(LEVELS - 1), { maxLength: 4 }),
      async (ops, nested, listenAt) => {
        const { chain, model, check, run } = createWorld((what) => { t.count(what); });
        const heard = new Map<number, number>();
        const queue = [...nested];
        // An emitter logs what a listener throws, so a failed check in one is kept to throw here.
        const failures: unknown[] = [];
        for (const at of listenAt) {
          chain[at]!.subscribe(() => {
            heard.set(at, chain[at]!.getVersion());
            try {
              check();
              const next = queue.shift();
              if (!next) return;
              t.count('nested');
              run(next);
              check();
            } catch (error) {
              failures.push(error);
            }
          });
          heard.set(at, chain[at]!.getVersion());
        }
        for (const o of ops) {
          if (o.op === 'tick') {
            await new Promise<void>((resolve) => { setImmediate(resolve); });
            model.tick();
          } else run(o);
          if (failures.length > 0) throw failures[0];
          check();
          for (const [at, version] of heard) expect(version).toBe(chain[at]!.getVersion());
        }
      },
    ), runs(RUNS));
    t.atLeast('nested', 100);
    t.atLeast('conflict', 50);
  }, timeoutFor(RUNS, 10));
});

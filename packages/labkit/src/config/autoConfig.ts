import { type PrefLeaf, prefAutoValue, prefCanAuto, prefStartsAuto } from '@weasel-js/prefs';
import type { ConfigAsker } from './asker';
import { isAuto } from './auto';
import { type ConfigLeafSchema, configLeafAt, configLeaves } from './leaves';
import {
  configPathJoin,
  configValueAt,
  isConfigPathUnder,
  isRecord,
  ownAt,
  setOwn,
  withConfigValueAt,
} from './path';
import type { ResolvedConfig } from './types';

type Resolver = (config: Record<string, unknown>, asker?: ConfigAsker) => unknown;

/** Reads a labkit-only extra off a resolved leaf. `PrefLeaf` has no field for
 *  these; they ride as extra keys and survive the resolve walk. */
function extra<T>(leaf: PrefLeaf, key: 'autoResolve' | 'autoQuote'): T | undefined {
  return (leaf as unknown as Record<string, T | undefined>)[key];
}

/** The resolver a leaf's `.auto(fn)` declared, which computes it while it is auto ahead of anything the
 *  schema says (`prefAutoValue`). */
export function autoResolverOf(leaf: PrefLeaf): Resolver | undefined {
  return extra<Resolver>(leaf, 'autoResolve');
}

/** Whether a leaf's auto row reads out its value beside the word: `.quote()`. */
export function autoQuotes(leaf: PrefLeaf): boolean {
  return extra<boolean>(leaf, 'autoQuote') === true;
}

/** The dotted paths a schema declares as starting auto — every leaf that said
 *  `.initial(AUTO)`. This is what seeds a new trial's unpinned set. */
export function startAutoPathsOf(resolved: ResolvedConfig): string[] {
  const out: string[] = [];
  for (const [path, leaf] of configLeaves(resolved.group)) {
    if (prefStartsAuto(leaf)) out.push(path);
  }
  return out;
}

/**
 * The config an instrument reads: the stored one, with every unpinned path at
 * what it reads while auto (`prefAutoValue`): its resolver's value, else its
 * `auto.value`, never its default. A path where neither gives one is removed:
 * the instrument is that leaf's resolver (`.auto()`), and reading `undefined`
 * is how it knows to work the value out.
 *
 * Resolution is demand-driven — a resolver reading another unpinned path
 * forces that one first, whatever order the schema declared them in — so a
 * cycle is a real cycle and not an ordering accident.
 */
export function resolveAutoConfig<TC>(
  resolved: ResolvedConfig,
  config: TC,
  autoPaths: ReadonlySet<string>,
): TC {
  if (autoPaths.size === 0) return config;

  const resolvers = new Map<string, Resolver | undefined>();
  const leaves = new Map<string, PrefLeaf>();
  for (const [path, leaf] of configLeaves(resolved.group)) {
    // A mark on a leaf that never opted into auto is stale: it stays pinned.
    if (!autoPaths.has(path) || !prefCanAuto(leaf)) continue;
    resolvers.set(path, autoResolverOf(leaf));
    leaves.set(path, leaf);
  }
  if (resolvers.size === 0) return config;

  // Drop first, so a resolver reading a still-unresolved auto path sees
  // `undefined` rather than a stale pinned value it would silently believe.
  let out = config as unknown as Record<string, unknown>;
  for (const path of resolvers.keys()) out = dropAtPath(out, path);

  const inFlight = new Set<string>();
  const done = new Set<string>();

  const need = (path: string): void => {
    if (done.has(path)) return;
    if (inFlight.has(path)) {
      throw new Error(`[labkit] auto resolver cycle at "${path}"`);
    }
    const resolve = resolvers.get(path);
    const leaf = leaves.get(path);
    if (leaf === undefined) {
      done.add(path);
      return;
    }
    inFlight.add(path);
    try {
      // Read `out` only after the resolver has run: it forces its own
      // dependencies, and each of those replaced `out`.
      const computed = resolve?.(
        demand(() => out, { resolvers, need, resolving: inFlight, self: path }),
        resolved.asker,
      );
      const value = prefAutoValue(leaf, computed);
      if (value !== undefined) out = withConfigValueAt(out, path, value);
    } finally {
      inFlight.delete(path);
    }
    done.add(path);
  };

  for (const path of resolvers.keys()) need(path);
  return out as unknown as TC;
}

interface Demand {
  resolvers: ReadonlyMap<string, Resolver | undefined>;
  need: (path: string) => void;
  resolving: ReadonlySet<string>;
  /** The path whose resolver reads this config: its own key reads as absent, as `in` says, never as a cycle. */
  self: string;
}

/**
 * The config a resolver reads. A key that is itself unpinned is forced before it is handed back, at any depth: a
 * group holding unpinned leaves comes back as a view of its own that forces them the same way. That is what makes
 * declaration order irrelevant and turns a genuine loop into a named error. Enumerating the config or testing a key
 * with `in` forces every such key first, except one already being resolved, which reads as absent. The resolver's
 * own key always reads as absent, so it can fall back on something else.
 */
function demand(read: () => Record<string, unknown>, d: Demand, at = ''): Record<string, unknown> {
  const pathOf = (key: string): string => (at === '' ? key : `${at}.${key}`);
  const settle = (key: string | symbol): void => {
    if (typeof key !== 'string') return;
    const path = pathOf(key);
    if (d.resolvers.has(path) && !d.resolving.has(path)) d.need(path);
  };
  const holdsAuto = (path: string): boolean => {
    for (const p of d.resolvers.keys()) if (p.startsWith(`${path}.`)) return true;
    return false;
  };
  /** `value`, read at `key`, as the resolver sees it: a group holding unpinned leaves as a view forcing them. */
  const view = (key: string | symbol, value: unknown): unknown => {
    if (typeof key !== 'string' || !isRecord(value) || !holdsAuto(pathOf(key))) return value;
    const group = (): Record<string, unknown> => {
      const held = ownAt(read(), key);
      return isRecord(held) ? held : {};
    };
    return demand(group, d, pathOf(key));
  };
  // A target of its own, never the config: every trap reads `read()`, and a frozen config as the target would
  // make reporting a key a resolver has since written break the proxy's invariants.
  return new Proxy({} as Record<string, unknown>, {
    get(_target, key) {
      if (typeof key === 'string' && pathOf(key) !== d.self && d.resolvers.has(pathOf(key))) {
        d.need(pathOf(key));
      }
      return view(key, Reflect.get(read(), key));
    },
    has(_target, key) {
      settle(key);
      return Reflect.has(read(), key);
    },
    ownKeys() {
      const prefix = at === '' ? '' : `${at}.`;
      for (const path of d.resolvers.keys()) {
        const rest = path.slice(prefix.length);
        if (path.startsWith(prefix) && !rest.includes('.')) settle(rest);
      }
      return Reflect.ownKeys(read());
    },
    getOwnPropertyDescriptor(_target, key) {
      settle(key);
      const found = Reflect.getOwnPropertyDescriptor(read(), key);
      return found && { ...found, value: view(key, found.value), configurable: true };
    },
  });
}

/** A copy of `config` with the dotted path removed, copying every record on
 *  the way down. A path that is not there comes back unchanged. */
function dropAtPath(config: Record<string, unknown>, path: string): Record<string, unknown> {
  const [head, ...rest] = path.split('.');
  if (head === undefined || !Object.hasOwn(config, head)) return config;
  if (rest.length === 0) {
    const { [head]: _dropped, ...kept } = config;
    return kept;
  }
  const child = config[head];
  if (!isRecord(child)) return config;
  return { ...config, [head]: dropAtPath(child, rest.join('.')) };
}

/**
 * What writing `value` at `path` makes of a trial's raw config and its set of
 * unpinned paths. A write pins every leaf at or under `path`, except where it
 * holds the `AUTO` sentinel: that leaf joins the set and keeps what it last
 * held, so a group's value can unpin some leaves and pin the rest in one write
 * (a reset). `AUTO` where `schema` has a group, or nothing, changes nothing
 * there: write it at each leaf, or a record of them. With no `schema`, every
 * path is taken as a leaf's. Both the store and the chrome go through this, so
 * they cannot disagree about what a write meant.
 */
export function applyConfigWrite<TC>(
  schema: ConfigLeafSchema | undefined,
  config: TC,
  autoPaths: readonly string[],
  path: string,
  value: unknown,
): { config: TC; autoPaths: readonly string[] } {
  const sentinels: string[] = [];
  const held = configValueAt(config as Record<string, unknown>, path);
  const stored = withoutAuto(value, path, held, sentinels);
  const isLeaf = (p: string): boolean => !schema || configLeafAt(schema, p) !== undefined;
  const left = sentinels.filter((p) => !isLeaf(p));
  const next = [
    ...autoPaths.filter(
      (p) => !isConfigPathUnder(p, path) || left.some((at) => isConfigPathUnder(p, at)),
    ),
    ...sentinels.filter(isLeaf),
  ];
  const same = next.length === autoPaths.length && next.every((p) => autoPaths.includes(p));
  return {
    config: isAuto(value) ? config : withConfigValueAt(config, path, stored),
    autoPaths: same ? autoPaths : next,
  };
}

/** `value` with each `AUTO` sentinel in it replaced by what `held` has there, its path added to `sentinels`. */
function withoutAuto(value: unknown, at: string, held: unknown, sentinels: string[]): unknown {
  if (isAuto(value)) {
    sentinels.push(at);
    return held;
  }
  if (!isRecord(value)) return value;
  let out: Record<string, unknown> | undefined;
  for (const [key, child] of Object.entries(value)) {
    const next = withoutAuto(
      child,
      configPathJoin(at, key),
      isRecord(held) ? ownAt(held, key) : undefined,
      sentinels,
    );
    if (next === child) continue;
    out ??= { ...value };
    setOwn(out, key, next);
  }
  return out ?? value;
}

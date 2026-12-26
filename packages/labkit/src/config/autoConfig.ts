import {
  type PrefGroup,
  type PrefLeaf,
  prefAutoValue,
  prefCanAuto,
  prefHoldsValue,
  prefStartsAuto,
} from '@weasel-js/prefs';
import { createPart } from '@weasel-js/registry';
import type { ConfigAsker } from './asker';
import { isAuto } from './auto';
import { type ConfigLeafSchema, configLeaves } from './leaves';
import {
  configPathJoin,
  configValueAt,
  isConfigPathUnder,
  isRecord,
  ownAt,
  schemaNodeAt,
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
 *
 * A resolver reads the trial's own config, as the instrument is handed it. Handed a config with the lab's values
 * of the `over` schema merged in, as a settings panel is, a value of that schema at a path no node of the trial's
 * own describes reads as absent to a resolver (to a read, `in` and enumeration alike), so the panel resolves what
 * the instrument does. The returned config keeps those values, for alias rows and conditions.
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

  const overOnly = overOnlyPaths(resolved);
  const inFlight = new Set<string>();
  const done = new Set<string>();
  const readable = new Set<string>();
  for (const [path, resolve] of resolvers) {
    if (resolve !== undefined || prefAutoValue(leaves.get(path) as PrefLeaf) !== undefined)
      readable.add(path);
  }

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
        demand(() => out, { readable, need, self: path, overOnly, origin: config as Record<string, unknown> }),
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
  /** Every auto path a resolver may read, each with a resolver or an `auto.value`: one with neither reads as nothing,
   *  so a view leaves it out. */
  readable: ReadonlySet<string>;
  need: (path: string) => void;
  /** The path whose resolver reads this config: it is left out, as `in` says, never a cycle. */
  self: string;
  /** Whether a path holds a value of the `over` schema and of no node of the trial's own: it reads as absent.
   *  Undefined with no `over`. */
  overOnly: ((path: string) => boolean) | undefined;
  /** The config as handed in, before any path was resolved: its key order is the view's. */
  origin: Record<string, unknown>;
}

/** Which paths belong to the schema `resolved` is drawn over and to no node of its own; none without one. */
function overOnlyPaths(resolved: ResolvedConfig): ((path: string) => boolean) | undefined {
  const { over, group } = resolved;
  if (over === undefined) return undefined;
  const root = ('children' in over ? over : { children: over.members }) as PrefGroup;
  // An alias of the trial's own holds no value, so the leaf it shows answers for its path.
  const ownHolds = (path: string): boolean => {
    const node = schemaNodeAt(group, path);
    return node !== undefined && ('children' in node || prefHoldsValue(node));
  };
  return (path) => !ownHolds(path) && schemaNodeAt(root, path) !== undefined;
}

/** `value` held at `at`, without what it holds of the `over` schema alone, copying each record on the way down. */
function withoutOver(value: unknown, at: string, overOnly: (path: string) => boolean): unknown {
  if (!isRecord(value)) return value;
  const out: Record<string, unknown> = {};
  let changed = false;
  for (const [key, child] of Object.entries(value)) {
    const path = configPathJoin(at, key);
    if (overOnly(path)) {
      changed = true;
      continue;
    }
    const kept = withoutOver(child, path, overOnly);
    if (kept !== child) changed = true;
    setOwn(out, key, kept);
  }
  return changed ? out : value;
}

/**
 * The config a resolver reads: a plain object with no prototype, built from the schema's auto paths rather than from
 * how far resolution has got. A pinned value is an own data property. An auto leaf is an own enumerable getter that
 * forces it first, at any depth, and a group holding one is a getter for a view of the same sort, whether or not the
 * stored config holds that group. The resolver's own path is left out, so it can fall back on something else.
 *
 * So `in` and `Object.keys` answer from the schema and force nothing, while reading a value, a spread, JSON or
 * `structuredClone` forces what it reads. Declaration order never changes an answer: a read that reaches a path
 * still being resolved is a real cycle, and throws naming it.
 */
function demand(read: () => Record<string, unknown>, d: Demand, at = ''): Record<string, unknown> {
  const pathOf = (key: string): string => (at === '' ? key : `${at}.${key}`);
  const prefix = at === '' ? '' : `${at}.`;
  const group = (): Record<string, unknown> => {
    const held = at === '' ? read() : configValueAt(read(), at);
    return isRecord(held) ? held : {};
  };
  // What each key under `at` is: an auto leaf to force, or a group holding one.
  const autoKeys = new Map<string, 'leaf' | 'group'>();
  for (const path of d.readable) {
    if (path === d.self || !path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    const dot = rest.indexOf('.');
    if (dot === -1) autoKeys.set(rest, 'leaf');
    else if (!autoKeys.has(rest.slice(0, dot))) autoKeys.set(rest.slice(0, dot), 'group');
  }

  const out = Object.create(null) as Record<string, unknown>;
  const define = (key: string, how: 'leaf' | 'group'): void => {
    const path = pathOf(key);
    let nested: Record<string, unknown> | undefined;
    Object.defineProperty(out, key, {
      enumerable: true,
      get:
        how === 'leaf'
          ? () => {
              d.need(path);
              return ownAt(group(), key);
            }
          : () => {
              nested ??= demand(read, d, path);
              return nested;
            },
    });
  };
  const stored = group();
  const place = (key: string): void => {
    if (Object.hasOwn(out, key)) return;
    const how = autoKeys.get(key);
    if (how !== undefined) define(key, how);
    else if (Object.hasOwn(stored, key) && !d.overOnly?.(pathOf(key)))
      Object.defineProperty(out, key, {
        value: d.overOnly
          ? withoutOver(ownAt(stored, key), pathOf(key), d.overOnly)
          : ownAt(stored, key),
        enumerable: true,
        writable: true,
      });
  };
  // Keys in the order the config was handed in, then the schema's auto keys it lacks in declaration order: a path
  // resolution has already written moves nothing, so which resolver ran first never reorders what one enumerates.
  const origin = at === '' ? d.origin : configValueAt(d.origin, at);
  if (isRecord(origin)) for (const key of Object.keys(origin)) place(key);
  for (const key of autoKeys.keys()) place(key);
  for (const key of Object.keys(stored)) place(key);
  return out;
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

/** What the schema `applyConfigWrite` writes under says: its leaves, and who asks a resolver seeding a pinned value. */
export type ConfigWriteSchema = ConfigLeafSchema & { asker?: ConfigAsker };

/** The leaves of a schema's group that can be auto, by path: those `resolveAutoConfig` honors. An object leaf's field
 *  is no setting of its own, and a leaf that never opted in stays pinned. */
const autoLeavesOf = createPart((group: PrefGroup): ReadonlyMap<string, PrefLeaf> => {
  const map = new Map<string, PrefLeaf>();
  for (const [path, leaf] of configLeaves(group)) if (prefCanAuto(leaf)) map.set(path, leaf);
  return map;
});

/** The paths of `auto` the schema lets be auto: the marks `resolveAutoConfig` honors, `auto` itself where it honors
 *  all of them. A mark on a leaf that never opted in is stale, and kept in the store for a schema that later may. */
export function honoredAutoPaths(
  schema: ConfigLeafSchema | undefined,
  auto: ReadonlySet<string>,
): ReadonlySet<string> {
  if (!schema || auto.size === 0) return auto;
  const leaves = autoLeavesOf(schema.group);
  let out: Set<string> | undefined;
  for (const path of auto) {
    if (leaves.has(path)) continue;
    out ??= new Set(auto);
    out.delete(path);
  }
  return out ?? auto;
}

/**
 * What writing `value` at `path` makes of a trial's raw config and its set of
 * unpinned paths. A write pins every auto leaf at, under or above `path`, except where it
 * holds the `AUTO` sentinel: a leaf that can be auto joins the set and keeps what it last
 * held, so a group's value can unpin some leaves and pin the rest in one write
 * (a reset). `AUTO` anywhere else (a group, a leaf that never opted into auto, an
 * object's field, or nothing) changes nothing there: write it at each leaf, or a record of them.
 * Writing a field of an auto object pins the object from the value it reads while auto,
 * so its other fields keep what its control showed. With no `schema`, every
 * path is taken as a leaf's. Both the store and the chrome go through this, so
 * they cannot disagree about what a write meant.
 */
export function applyConfigWrite<TC>(
  schema: ConfigWriteSchema | undefined,
  config: TC,
  autoPaths: readonly string[],
  path: string,
  value: unknown,
): { config: TC; autoPaths: readonly string[] } {
  const sentinels: string[] = [];
  const held = configValueAt(config as Record<string, unknown>, path);
  const stored = withoutAuto(value, path, held, sentinels, new Set());
  const autoLeaves = schema && autoLeavesOf(schema.group);
  const canAuto = (p: string): boolean => !autoLeaves || autoLeaves.has(p);
  const left = sentinels.filter((p) => !canAuto(p));
  // An auto leaf above the write, which a value written into it pins; `AUTO` written there pins nothing.
  const above = isAuto(value)
    ? []
    : autoPaths.filter((p) => p !== path && isConfigPathUnder(path, p));
  const next = [
    ...autoPaths.filter(
      (p) =>
        !above.includes(p) &&
        (!isConfigPathUnder(p, path) || left.some((at) => isConfigPathUnder(p, at))),
    ),
    ...sentinels.filter(canAuto),
  ];
  const same = next.length === autoPaths.length && next.every((p) => autoPaths.includes(p));
  if (isAuto(value)) return { config, autoPaths: same ? autoPaths : next };
  let base = config;
  for (const at of above) base = seededAt(schema, base, autoPaths, at);
  return {
    config: withConfigValueAt(base, path, stored),
    autoPaths: same ? autoPaths : next,
  };
}

/** `config` with the auto leaf at `at` holding what it reads while auto, where its resolver or `auto.value` gives a
 *  value; as it was where none does, or with no schema to ask. */
function seededAt<TC>(
  schema: ConfigWriteSchema | undefined,
  config: TC,
  autoPaths: readonly string[],
  at: string,
): TC {
  if (!schema) return config;
  let reads: unknown;
  try {
    const resolving = {
      group: schema.group,
      over: schema.over,
      asker: schema.asker,
    } as ResolvedConfig;
    reads = configValueAt(resolveAutoConfig(resolving, config, new Set(autoPaths)), at);
  } catch {
    // A cycle among the resolvers: the write still lands, over the raw value.
    return config;
  }
  return reads === undefined ? config : withConfigValueAt(config, at, reads);
}

/** `value` with each `AUTO` sentinel in it replaced by what `held` has there, its path added to `sentinels`. A record
 *  met again inside itself is left as it is, so a cyclic value is written rather than walked without end. */
function withoutAuto(
  value: unknown,
  at: string,
  held: unknown,
  sentinels: string[],
  walking: Set<object>,
): unknown {
  if (isAuto(value)) {
    sentinels.push(at);
    return held;
  }
  if (!isRecord(value) || walking.has(value)) return value;
  walking.add(value);
  let out: Record<string, unknown> | undefined;
  for (const [key, child] of Object.entries(value)) {
    const next = withoutAuto(
      child,
      configPathJoin(at, key),
      isRecord(held) ? ownAt(held, key) : undefined,
      sentinels,
      walking,
    );
    if (next === child) continue;
    out ??= { ...value };
    setOwn(out, key, next);
  }
  walking.delete(value);
  return out ?? value;
}

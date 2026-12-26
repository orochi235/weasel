import type { ConfigAsker } from './asker';
import { isAuto } from './auto';
import { autoLeavesOf, resolveAutoConfig } from './autoConfig';
import type { ConfigLeafSchema } from './leaves';
import {
  configPathJoin,
  configSegments,
  configValueAt,
  isConfigPathUnder,
  isRecord,
  ownAt,
  setOwn,
  withConfigValueAt,
} from './path';
import type { ResolvedConfig } from './types';

/** What the schema `applyConfigWrite` writes under says: its leaves, and who asks a resolver seeding a pinned value. */
export type ConfigWriteSchema = ConfigLeafSchema & { asker?: ConfigAsker };

/** Nothing held at a path, which a replaced sentinel leaves out rather than writing as `undefined`. */
const ABSENT: unique symbol = Symbol('absent');

/** An `AUTO` in a written value: its path, and whether it sits in a list's entry, which is never a setting. */
interface Sentinel {
  at: string;
  listed: boolean;
}

/**
 * What writing `value` at `path` makes of a trial's raw config and its set of unpinned paths. `AUTO` at a leaf that
 * can be auto unpins it, which then keeps what it last held; `AUTO` anywhere else (a group, a leaf that never opted
 * into auto, an object's field, a list's entry, or nothing) changes nothing there, as though the value did not
 * mention it: it keeps what it holds, stays absent where nothing is held, and a list loses an entry it has no match
 * for. So a value holding nothing but sentinels pins nothing and writes nothing, as `AUTO` written at each leaf would.
 *
 * Any other write pins each auto leaf at, under or above `path` that it puts something into other than ignored
 * sentinels, so a group's value can unpin some leaves and pin the rest in one write (a reset). An auto object it pins
 * that it writes into only in part is first seeded from what the trial shows of it, `shown`, so its other fields keep
 * what its control showed; without `shown`, from what `schema` resolves it to. With no `schema`, every path a record
 * leads to is taken as a leaf's. Both the store and the chrome go through this, so they cannot disagree about what a
 * write meant.
 */
export function applyConfigWrite<TC>(
  schema: ConfigWriteSchema | undefined,
  config: TC,
  autoPaths: readonly string[],
  path: string,
  value: unknown,
  shown?: unknown,
): { config: TC; autoPaths: readonly string[] } {
  // (1) The sentinels, split into those a leaf honors and those that change nothing.
  const sentinels: Sentinel[] = [];
  collect(value, path, false, sentinels, new Set());
  const autoLeaves = schema && autoLeavesOf(schema.group);
  const honors = (s: Sentinel): boolean => !s.listed && (!autoLeaves || autoLeaves.has(s.at));
  const honored = sentinels.filter(honors).map((s) => s.at);
  const ignored = sentinels.filter((s) => !honors(s)).map((s) => s.at);

  // (2) The auto leaves the write really pins.
  const effective = writesSomething(value, new Set());
  const pins = (p: string): boolean => {
    if (!effective) return false;
    if (p !== path && isConfigPathUnder(path, p)) return true;
    if (!isConfigPathUnder(p, path)) return false;
    const into = within(value, path, p);
    return into !== KEPT && (into === ABSENT || writesSomething(into, new Set()));
  };
  const pinned = autoPaths.filter(pins);
  const next = [
    ...autoPaths.filter((p) => !pinned.includes(p)),
    ...honored.filter((p) => !autoPaths.includes(p)),
  ];
  const keep = next.length === autoPaths.length && next.every((p) => autoPaths.includes(p));
  const nextAuto = keep ? autoPaths : [...new Set(next)];
  if (!effective) return { config, autoPaths: nextAuto };

  // (3) Seed each pinned object written into in part, or holding an ignored sentinel, from what it read while auto.
  const seeds = pinned.filter(
    (p) => !isConfigPathUnder(p, path) || ignored.some((at) => isConfigPathUnder(at, p)),
  );
  let base = config;
  if (seeds.length > 0) {
    const reading = shown === undefined ? readingOf(schema, config, autoPaths) : shown;
    for (const at of seeds) {
      const reads = reading === undefined ? undefined : configValueAt(reading, at);
      if (reads !== undefined) base = withConfigValueAt(base, at, reads);
    }
  }

  // (4) The ignored sentinels read as what the seeded base holds there.
  const stored = replaced(value, heldAt(base, path), new Set());
  return { config: withConfigValueAt(base, path, stored), autoPaths: nextAuto };
}

/** What `schema` resolves `config` to, as the trial reads it with no reports; undefined with no schema, or where the
 *  resolvers close a cycle, so the write lands over the raw value. */
function readingOf(
  schema: ConfigWriteSchema | undefined,
  config: unknown,
  autoPaths: readonly string[],
): unknown {
  if (!schema) return undefined;
  const resolving = { group: schema.group, over: schema.over, asker: schema.asker };
  try {
    return resolveAutoConfig(resolving as ResolvedConfig, config, new Set(autoPaths));
  } catch {
    return undefined;
  }
}

/** Each `AUTO` in `value`, which sits at `at`, through records and lists. A value met again inside itself is not
 *  walked again. */
function collect(
  value: unknown,
  at: string,
  listed: boolean,
  out: Sentinel[],
  walking: Set<object>,
): void {
  if (isAuto(value)) {
    out.push({ at, listed });
    return;
  }
  if (Array.isArray(value)) {
    if (walking.has(value)) return;
    walking.add(value);
    value.forEach((entry, i) => {
      collect(entry, configPathJoin(at, String(i)), true, out, walking);
    });
    walking.delete(value);
  } else if (isRecord(value) && !walking.has(value)) {
    walking.add(value);
    for (const key of Object.keys(value))
      collect(ownAt(value, key), configPathJoin(at, key), listed, out, walking);
    walking.delete(value);
  }
}

/** Whether writing `value` puts anything in place other than sentinels: an empty record or list does, replacing what
 *  was there. */
function writesSomething(value: unknown, walking: Set<object>): boolean {
  if (isAuto(value)) return false;
  let children: readonly unknown[];
  if (Array.isArray(value)) children = value;
  else if (isRecord(value)) children = Object.keys(value).map((key) => ownAt(value, key));
  else return true;
  if (children.length === 0 || walking.has(value as object)) return true;
  walking.add(value as object);
  const some = children.some((child) => writesSomething(child, walking));
  walking.delete(value as object);
  return some;
}

/** A sentinel above the path in a written value: what is there is kept. */
const KEPT: unique symbol = Symbol('kept');

/** What `value`, written at `path`, holds at `at`, a path at or under it: `ABSENT` where it says nothing, `KEPT`
 *  where a sentinel above `at` leaves it as it was. */
function within(value: unknown, path: string, at: string): unknown {
  let cur = value;
  const rest = at === path ? [] : configSegments(path === '' ? at : at.slice(path.length + 1));
  for (const segment of rest) {
    if (isAuto(cur)) return KEPT;
    if (!isRecord(cur) || !Object.hasOwn(cur, segment)) return ABSENT;
    cur = ownAt(cur, segment);
  }
  return cur;
}

/** What `config` holds at `path`, `ABSENT` where a key on the way is missing; a held `undefined` is held. */
function heldAt(config: unknown, path: string): unknown {
  let cur = config;
  for (const segment of configSegments(path)) {
    if (Array.isArray(cur) && /^\d+$/.test(segment) && Object.hasOwn(cur, segment))
      cur = (cur as unknown[])[Number(segment)];
    else if (isRecord(cur) && Object.hasOwn(cur, segment)) cur = ownAt(cur, segment);
    else return ABSENT;
  }
  return cur;
}

/** `value` with each `AUTO` in it replaced by what `held` has there: a record's key left out where nothing is held,
 *  and a list's entry where the held list has no such index. A value met again inside itself is written as it is. */
function replaced(value: unknown, held: unknown, walking: Set<object>): unknown {
  if (isAuto(value)) return held;
  if (Array.isArray(value)) {
    if (walking.has(value)) return value;
    walking.add(value);
    const entries: unknown[] = [];
    let changed = false;
    value.forEach((entry: unknown, i) => {
      const was = Array.isArray(held) && Object.hasOwn(held, i) ? (held as unknown[])[i] : ABSENT;
      const next = replaced(entry, was, walking);
      if (next !== entry) changed = true;
      if (next !== ABSENT) entries.push(next);
    });
    walking.delete(value);
    return changed ? entries : value;
  }
  if (!isRecord(value) || walking.has(value)) return value;
  walking.add(value);
  let record: Record<string, unknown> | undefined;
  for (const key of Object.keys(value)) {
    const child = ownAt(value, key);
    const was = isRecord(held) && Object.hasOwn(held, key) ? ownAt(held, key) : ABSENT;
    const next = replaced(child, was, walking);
    if (next === child) continue;
    if (record === undefined) {
      record = {};
      for (const k of Object.keys(value)) setOwn(record, k, ownAt(value, k));
    }
    if (next === ABSENT) delete record[key];
    else setOwn(record, key, next);
  }
  walking.delete(value);
  return record ?? value;
}

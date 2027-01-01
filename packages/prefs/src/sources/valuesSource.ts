import { prefIsEncoded } from '@weasel-js/prefs-schema/internal';
import { getOwn } from '@weasel-js/registry';
import { AUTO, prefCanAuto, prefStoredIsAtReset, prefStoredReset, type LeafReading } from '../autoReset';
import { type PrefGroup, type PrefSection, nestPrefValues, prefLeafAt, prefValueAt, prefValueOrDefault, type PrefLeaf } from '@weasel-js/prefs-schema';
import { sameLeafValue } from '../sameLeafValue';
import { sourceResetPlan, sourceRootAt, writeResetPlan } from './policy';
import { FREE_LEAF_STATUS, type PrefLeafStatus, type PrefsSource } from './prefsSource';

/** What a values map's owner keeps beside the values. */
export interface ValuesSourceOptions {
  /** The paths now unpinned. */
  auto?: ReadonlySet<string>;
  /** Hears a leaf unpinned or pinned. Without it no leaf is auto here. */
  onAutoChange?: (path: string, next: boolean) => void;
  /** Whether the leaf at a path may be auto here, beside opting in. Default: every one that opts in. */
  canAuto?: (path: string) => boolean;
  /** The paths whose values disagree, for a values map standing for several. */
  mixed?: ReadonlySet<string>;
  /** Puts a leaf back as its schema says, where the owner does that itself (a prefs store stores nothing for it). */
  onReset?: (path: string) => void;
  /** What the conditions over a path leave it. */
  stateAt?: (path: string) => PrefLeafStatus;
  /** The schema the form's aliases point into, where an alias row's leaf is found. */
  over?: PrefGroup | PrefSection;
  /** Whether the leaf at a path already is as a reset leaves it, where the owner holds more than the values show (a
   *  store's value under a selection not shown). Default: the value shown is its default, or it is auto as it
   *  starts. */
  isAtReset?: (path: string) => boolean;
}

const parentOf = (values: unknown, path: string): Record<string, unknown> | undefined => {
  const dot = path.lastIndexOf('.');
  const parent = dot === -1 ? values : prefValueAt(values, path.slice(0, dot));
  return typeof parent === 'object' && parent !== null ? (parent as Record<string, unknown>) : undefined;
};

/**
 * A source over one values map, read through `get` each time it is asked, so a host keeping the map in a store
 * can hand out one source for good. Writes go to `set`; a leaf holding nothing shows its default.
 */
export function createValuesSource(
  schema: PrefGroup | PrefSection,
  get: () => unknown,
  set: (path: string, value: unknown) => void,
  options: ValuesSourceOptions = {},
): PrefsSource {
  const { auto, onAutoChange, canAuto, mixed, onReset, stateAt = () => FREE_LEAF_STATUS, over, isAtReset } = options;
  const leafAt = (path: string) => prefLeafAt(sourceRootAt(schema, over, path), path);
  /** The leaf a reading of `path` is for: `asked`, where a schema holds a leaf there. */
  const leafRead = (path: string, asked: PrefLeaf | undefined): PrefLeaf | undefined => {
    const own = leafAt(path);
    return own && (asked ?? own);
  };
  const autoAt = (path: string, leaf = leafAt(path)): boolean | undefined => {
    if (!leaf || onAutoChange === undefined || !prefCanAuto(leaf) || !(canAuto?.(path) ?? true)) return undefined;
    return auto?.has(path) ?? false;
  };
  const write = (path: string, value: unknown): void => {
    if (value !== AUTO) set(path, value);
    else if (autoAt(path) !== undefined) onAutoChange?.(path, true);
  };
  const source: PrefsSource = {
    schema,
    ...(over ? { over } : {}),
    isAtReset: isAtReset ? (path) => isAtReset(path) : (path, asked) => {
      const leaf = asked ?? leafAt(path);
      if (!leaf) return true;
      if (mixed?.has(path)) return false;
      const values = get();
      return prefStoredIsAtReset(leaf, prefValueAt(values, path), prefIsEncoded(leaf) ? parentOf(values, path) : undefined, autoAt(path, leaf));
    },
    valueAt: (path, asked): LeafReading => {
      const leaf = leafRead(path, asked);
      const stored = prefValueAt(get(), path);
      const unpinned = autoAt(path, leaf);
      const at = unpinned === undefined ? {} : { auto: unpinned };
      if (mixed?.has(path)) return { value: undefined, mixed: true, each: [], ...at };
      const value = leaf ? prefValueOrDefault(leaf, stored) : stored;
      return { value, mixed: false, each: [value], ...at };
    },
    write,
    // An edit moves from the value shown, a leaf holding nothing its default, as `+=` on a field showing it does.
    update: (path, fn) => {
      const values = get();
      const leaf = leafAt(path);
      const stored = prefValueAt(values, path);
      write(path, fn(leaf ? prefValueOrDefault(leaf, stored) : stored, parentOf(values, path)));
    },
    autoAt: (path) => autoAt(path),
    setAuto: (path, next) => {
      if (autoAt(path) !== undefined) onAutoChange?.(path, next);
    },
    stateAt,
    reset: (targets) => {
      for (const { path, leaf, value } of sourceResetPlan(source, targets)) {
        if (onReset) onReset(path);
        else if (value === AUTO) onAutoChange?.(path, true);
        else {
          if (autoAt(path, leaf) === true) onAutoChange?.(path, false);
          set(path, value);
        }
      }
    },
  };
  return source;
}

function recordParent(values: Readonly<Record<string, unknown>> | undefined, path: string): Record<string, unknown> | undefined {
  const dot = path.lastIndexOf('.');
  if (!values) return undefined;
  const prefix = path.slice(0, dot + 1);
  const siblings = Object.entries(values)
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, value]) => [key.slice(prefix.length), value] as const);
  return nestPrefValues(Object.fromEntries(siblings));
}

/**
 * A source over values keyed by whole dotted paths, `{ 'tools.size': 3 }`, as a standalone bar or one control is
 * handed them. `leaves` says what each path holds; `mixed` the paths whose values disagree. A value is read as
 * held, with no default put in for one holding nothing.
 */
export function createRecordSource(
  leaves: Readonly<Record<string, PrefLeaf>>,
  values: Readonly<Record<string, unknown>> | undefined,
  onChange: ((path: string, value: unknown) => void) | undefined,
  { mixed, stateAt = () => FREE_LEAF_STATUS }: { mixed?: ReadonlySet<string>; stateAt?: (path: string) => PrefLeafStatus } = {},
): PrefsSource {
  const schema: PrefSection = { name: '', members: leaves };
  const write = (path: string, value: unknown): void => onChange?.(path, value);
  const source: PrefsSource = {
    schema,
    valueAt: (path): LeafReading => {
      if (mixed?.has(path)) return { value: undefined, mixed: true, each: [] };
      const value = values && getOwn(values, path);
      return { value, mixed: false, each: [value] };
    },
    write,
    update: (path, fn) => write(path, fn(values && getOwn(values, path), recordParent(values, path))),
    isAtReset: (path) => {
      const leaf = getOwn(leaves, path);
      if (!leaf) return true;
      const reading = source.valueAt(path);
      return !reading.mixed && (prefIsEncoded(leaf)
        ? prefStoredIsAtReset(leaf, reading.value, recordParent(values, path))
        : sameLeafValue(leaf, reading.value, prefStoredReset(leaf)));
    },
    autoAt: () => undefined,
    stateAt,
    reset: (paths) => writeResetPlan(sourceResetPlan(source, paths), write),
  };
  return source;
}

import { useLatest } from '@weasel-js/core';
import {
  isPrefLeaf,
  isPrefSection,
  type PrefGroup,
  type PrefLeaf,
  type PrefSection,
  prefReader,
  prefSchemaHolding,
} from '@weasel-js/prefs';
import {
  createContext,
  createElement,
  type ReactNode,
  useCallback,
  useContext,
  useInsertionEffect,
  useMemo,
  useState,
} from 'react';
import { schemaLeafAt } from './leaves';
import { configSegments, configValueAt, isRecord, ownAt, setOwn, withConfigValueAt } from './path';
import type { ResolvedConfig } from './types';

/**
 * Where a lab keeps the values of the schemas its instruments' configs are
 * drawn over (`f.schema(nodes, { over })`): one record by path, and its
 * writer. `<Lab over>` takes the app's, since that schema is the app's — its
 * preferences dialog edits the same values. A lab given none keeps them
 * itself, in memory, shared by every trial.
 */
export interface LabOver {
  values: Readonly<Record<string, unknown>>;
  /** Writes one value. `values` must hold the outcome by the commit this call's update lands in, as a React state
   *  setter's does, whether it took the value, changed it or refused it: from that commit on, the lab reads
   *  `values` as the truth. A store that lands later reads as its old value until it does. */
  set: (path: string, value: unknown) => void;
}

/** What an instrument is handed of the schema its config is drawn over. */
export interface OverAccess {
  /** The value at a path of that schema as the app's store holds it: the lab's, or what the leaf holds with
   *  nothing stored, its default. An encoded leaf's value comes in its stored form, the one `set` takes, which
   *  `prefDecodedValue` reads as its control shows it. */
  read: (path: string) => unknown;
  /** Writes one, through the lab's `over`. */
  set: (path: string, value: unknown) => void;
}

/** The surrounding lab's `over`. Null outside a lab. */
export const LabOverContext = createContext<LabOver | null>(null);

/** The values a lab's `over` holds as its writes leave them: those no commit has carried yet over its `values`. */
export interface PendingOver {
  /** The lab's committed values with every write made through it since, in the order made, over them. */
  values: () => Readonly<Record<string, unknown>>;
}

/** The surrounding lab's {@link PendingOver}. Null outside a lab. */
export const PendingOverContext = createContext<PendingOver | null>(null);

interface PendingWrite {
  path: string;
  value: unknown;
  /** Its place in the order of the lab's writes. */
  n: number;
}

function createPendingOver(initial: Readonly<Record<string, unknown>>) {
  let committed = initial;
  let writes: PendingWrite[] = [];
  let next = 0;
  return {
    values: (): Readonly<Record<string, unknown>> =>
      writes.reduce<Readonly<Record<string, unknown>>>(
        (v, w) => withConfigValueAt(v, w.path, w.value),
        committed,
      ),
    /** Holds a write; answers its number. */
    add(path: string, value: unknown): number {
      next += 1;
      writes.push({ path, value, n: next });
      return next;
    },
    /** A commit carrying `values`, and every write numbered up to `upTo`. */
    commit(values: Readonly<Record<string, unknown>>, upTo: number): void {
      committed = values;
      if (writes.some((w) => w.n <= upTo)) writes = writes.filter((w) => w.n > upTo);
    },
  };
}

/**
 * Provides `over` to a lab with one record of the writes made through it that no commit has carried yet, which
 * every trial reads and writes through: a write is seen at once by every trial, a second write in the same event
 * included. Each write calls `over.set` and, in the same event, numbers itself in the provider's state, so React
 * commits the two together; once that commit lands, `over.values` is the truth for every write up to it, whether it
 * took the write, wrote something else over it, or refused it.
 */
export function LabOverProvider({ over, children }: { over: LabOver; children: ReactNode }) {
  const [pending] = useState(() => createPendingOver(over.values));
  const [written, setWritten] = useState(0);
  const latest = useLatest(over);
  // Ahead of every layout effect, so nothing reads a write the commit has already settled.
  const { values } = over;
  useInsertionEffect(() => pending.commit(values, written), [pending, values, written]);
  const set = useCallback(
    (path: string, value: unknown) => {
      const n = pending.add(path, value);
      latest.current.set(path, value);
      setWritten(n);
    },
    [pending, latest],
  );
  const wrapped = useMemo<LabOver>(() => ({ values, set }), [values, set]);
  const reads = useMemo<PendingOver>(() => ({ values: pending.values }), [pending]);
  return createElement(
    LabOverContext.Provider,
    { value: wrapped },
    createElement(PendingOverContext.Provider, { value: reads }, children),
  );
}

const NO_VALUES: Readonly<Record<string, unknown>> = {};

/** `given`, or values the caller keeps for itself where it was given none. */
export function useKeptOver(given: LabOver | undefined): LabOver {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const set = useCallback(
    (path: string, value: unknown) => setValues((v) => withConfigValueAt(v, path, value)),
    [],
  );
  const kept = useMemo<LabOver>(() => ({ values, set }), [values, set]);
  return given ?? kept;
}

/** The values the lab keeps for the schemas its configs are drawn over; none outside a lab. */
export function useLabOverValues(): Readonly<Record<string, unknown>> {
  return useContext(LabOverContext)?.values ?? NO_VALUES;
}

/** A trial's config with the lab's `over` values beside it, the trial's own winning wherever it holds the key,
 *  even as `undefined`, a cleared value: the one record a panel drawn over another schema reads both from.
 *  `over`, that schema, keeps a value of a leaf that is not an object (a map, a list) whole, as the trial holds it,
 *  in either of its forms: a group, or a section keyed by whole paths. */
export function withOverValues(
  config: unknown,
  values: Readonly<Record<string, unknown>>,
  over?: PrefGroup | PrefSection,
): Record<string, unknown> {
  const leafAt = (path: string): PrefLeaf | undefined =>
    over === undefined ? undefined : schemaLeafAt(over, path);
  return beside(isRecord(config) ? config : {}, values, '', leafAt) as Record<string, unknown>;
}

function beside(
  own: Record<string, unknown>,
  lab: Record<string, unknown>,
  at: string,
  leafAt: (path: string) => PrefLeaf | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...own };
  for (const [key, value] of Object.entries(lab)) {
    if (!Object.hasOwn(own, key)) setOwn(out, key, value);
    else {
      const held = ownAt(own, key);
      const path = at === '' ? key : `${at}.${key}`;
      const leaf = leafAt(path);
      const within = leaf === undefined || leaf.kind === 'object';
      if (within && isRecord(held) && isRecord(value))
        setOwn(out, key, beside(held, value, path, leafAt));
    }
  }
  return out;
}

/** Every leaf of `children` with the path its value is held at: a segment per key under a group, nothing for a
 *  section, so a section schema's leaves sit at their own whole keys, through any nested sections. */
function* leavesUnder(
  children: Readonly<Record<string, PrefLeaf | PrefGroup | PrefSection>>,
  at: string,
): Generator<[string, PrefLeaf]> {
  for (const [key, child] of Object.entries(children)) {
    if (isPrefLeaf(child)) yield [at === '' ? key : `${at}.${key}`, child];
    else if (isPrefSection(child)) yield* leavesUnder(child.members, at);
    else yield* leavesUnder(child.children, at === '' ? key : `${at}.${key}`);
  }
}

/** Whether `values` holds a key at each segment of `path`, a held `undefined` included. */
function holdsAt(values: unknown, path: string): boolean {
  let cur = values;
  for (const segment of configSegments(path)) {
    if (!isRecord(cur) || !Object.hasOwn(cur, segment)) return false;
    cur = ownAt(cur, segment);
  }
  return true;
}

/** The part of the lab's `values` that `over` holds a leaf for: the values of that schema, without the other
 *  schemas' a lab keeps beside them. A leaf's value is kept whole, an object leaf's fields its schema does not
 *  describe included. */
export function overValuesIn(
  values: Readonly<Record<string, unknown>>,
  over: PrefGroup | PrefSection,
): Record<string, unknown> {
  let out: Record<string, unknown> = {};
  const children = isPrefSection(over) ? over.members : over.children;
  for (const [path] of leavesUnder(children, '')) {
    if (holdsAt(values, path)) out = withConfigValueAt(out, path, configValueAt(values, path));
  }
  return out;
}

/** Whether a write to `path` belongs to the schema `resolved` is drawn over: no leaf of its own holds the
 *  value there, and one of that schema does. */
export function writesOver(resolved: ResolvedConfig, path: string): boolean {
  const { over, group } = resolved;
  if (over === undefined) return false;
  // Asked the other way round, `over` comes back only where a leaf of it holds the path.
  return (
    prefSchemaHolding(group, path, over) === over && prefSchemaHolding(over, path, group) === over
  );
}

/** {@link OverAccess} for `over`, read from the surrounding lab's values, or outside a lab from values kept here;
 *  none without an `over`. */
export function useOverAccess(over: PrefGroup | PrefSection | undefined): OverAccess | undefined {
  const lab = useKeptOver(useContext(LabOverContext) ?? undefined);
  return useMemo(() => {
    if (over === undefined) return undefined;
    return { read: prefReader(over, lab.values), set: lab.set };
  }, [over, lab]);
}

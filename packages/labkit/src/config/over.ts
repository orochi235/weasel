import {
  type PrefGroup,
  type PrefLeaf,
  type PrefSection,
  prefReader,
  prefSchemaHolding,
} from '@weasel-js/prefs';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { isRecord, ownAt, schemaChildAt, setOwn, withConfigValueAt } from './path';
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
 *  `over`, that schema, keeps a value of a leaf that is not an object (a map, a list) whole, as the trial holds it. */
export function withOverValues(
  config: unknown,
  values: Readonly<Record<string, unknown>>,
  over?: PrefGroup | PrefSection,
): Record<string, unknown> {
  const schema = over !== undefined && 'children' in over ? over : undefined;
  return beside(isRecord(config) ? config : {}, values, schema) as Record<string, unknown>;
}

function beside(
  own: Record<string, unknown>,
  lab: Record<string, unknown>,
  node: PrefLeaf | PrefGroup | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...own };
  for (const [key, value] of Object.entries(lab)) {
    if (!Object.hasOwn(own, key)) setOwn(out, key, value);
    else {
      const held = ownAt(own, key);
      const child = schemaChildAt(node, key);
      const within = child === undefined || !('kind' in child) || child.kind === 'object';
      if (within && isRecord(held) && isRecord(value)) setOwn(out, key, beside(held, value, child));
    }
  }
  return out;
}

/** The part of the lab's `values` that `over` holds a node for: the values of that schema, without the other
 *  schemas' a lab keeps beside them. A leaf's value is kept whole. */
export function overValuesIn(
  values: Readonly<Record<string, unknown>>,
  over: PrefGroup | PrefSection,
): Record<string, unknown> {
  const root = ('children' in over ? over : { children: over.members }) as PrefGroup;
  return heldBy(values, root);
}

function heldBy(
  values: Readonly<Record<string, unknown>>,
  node: PrefGroup,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    const child = schemaChildAt(node, key);
    if (child === undefined) continue;
    setOwn(
      out,
      key,
      'children' in child && isRecord(value) ? heldBy(value, child as PrefGroup) : value,
    );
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

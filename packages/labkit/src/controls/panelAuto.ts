import { useMemo, useRef, useState } from 'react';
import { AUTO, isAuto } from '../config/auto';
import { applyConfigWrite, startAutoPathsOf } from '../config/autoConfig';
import { type ConfigLeafSchema, configLeaves } from '../config/leaves';
import { configValueAt, isConfigPathUnder } from '../config/path';
import type { ResolvedConfig } from '../config/types';

type Write = (path: string, value: unknown) => void;
type SetAuto = (fn: (prev: ReadonlySet<string>) => ReadonlySet<string>) => void;

const startSet = (resolved: ResolvedConfig): ReadonlySet<string> =>
  new Set(startAutoPathsOf(resolved));

/** What a panel's own auto set is kept for: the schema's leaf paths, and which of them start auto, as sets. */
const schemaShape = (resolved: ResolvedConfig): string => {
  const leaves = Array.from(configLeaves(resolved.group), ([path]) => path);
  return `${leaves.sort().join('\n')}\n*${startAutoPathsOf(resolved).sort().join('\n')}`;
};

/**
 * Which rows are unpinned. An owner that tracks the set decides what a dot means; one that does not gets a
 * panel that decides for itself, because the alternative is handing it a sentinel it would write into the
 * config as though it were a value.
 */
export function usePanelAuto(given: ReadonlySet<string> | undefined, resolved: ResolvedConfig) {
  // A panel keeping its own set opens with the leaves its schema starts auto, as a trial does, and opens
  // afresh on a schema of other leaves. A schema resolved anew each render keeps its pins: the set is keyed
  // by what the schema holds, not by the object.
  const shape = useMemo(() => schemaShape(resolved), [resolved]);
  const [held, setOwn] = useState(() => ({ shape, paths: startSet(resolved) }));
  // The rest of this render reads the new schema's set too: the last one's can close a cycle among its resolvers.
  const own = held.shape === shape ? held : { shape, paths: startSet(resolved) };
  if (own !== held) setOwn(own);
  const setOwnAuto: SetAuto = (fn) =>
    setOwn((prev) => {
      const paths = fn(prev.paths);
      return paths === prev.paths ? prev : { shape: prev.shape, paths };
    });
  return { given, auto: given ?? own.paths, shape, setOwnAuto };
}

/**
 * The writes a panel's rows make, and what hands a row to its resolver or takes it back. An owner tracking
 * the set hears every edit as a write that pins, and a sentinel in a group's value (a reset) as unpinning that
 * leaf; a panel tracking its own does both here, as `applyConfigWrite` says. A draft pins too, so the row
 * follows the edit, and `cancelDraft`, run when an edit ends in a cancel, takes the pin back with the value
 * stored under it.
 */
export function usePanelWrites(
  { given, auto, shape, setOwnAuto }: ReturnType<typeof usePanelAuto>,
  schema: ConfigLeafSchema,
  config: Record<string, unknown>,
  writes: { setConfig: Write; draftConfig?: Write },
) {
  // Kept per schema shape: a schema of other leaves ends every draft the last one started.
  const drafts = useRef({ shape, map: new Map<string, { stored: unknown }>() });
  // Kept per schema shape, and asked for only in handlers: a schema of other leaves ends every draft the last
  // one started.
  const drafted = (): Map<string, { stored: unknown }> => {
    if (drafts.current.shape !== shape) drafts.current = { shape, map: new Map() };
    return drafts.current.map;
  };
  const mark = (path: string, next: boolean): void =>
    setOwnAuto((prev) => {
      if (prev.has(path) === next) return prev;
      const now = new Set(prev);
      if (next) now.add(path);
      else now.delete(path);
      return now;
    });
  const pinning =
    (write: Write) =>
    (path: string, value: unknown): void => {
      // Folded into the latest set, not this render's: a reset of several leaves writes each in one event.
      setOwnAuto((prev) => {
        const { autoPaths } = applyConfigWrite(schema, config, [...prev], path, value);
        return autoPaths.length === prev.size && autoPaths.every((p) => prev.has(p))
          ? prev
          : new Set(autoPaths);
      });
      // What a write stores does not depend on the set, only on the sentinels in `value`.
      if (!isAuto(value))
        write(path, configValueAt(applyConfigWrite(schema, config, [], path, value).config, path));
    };
  const settle = pinning(writes.setConfig);
  const setConfig: Write = (path, value) => {
    // A group's write settles every leaf under it, so it ends their drafts too.
    for (const at of [...drafted().keys()]) if (isConfigPathUnder(at, path)) drafted().delete(at);
    settle(path, value);
  };
  const draftConfig = writes.draftConfig && draftPinning(writes.draftConfig);
  function draftPinning(write: Write): Write {
    const pin = pinning(write);
    return (path, value) => {
      if (!drafted().has(path) && auto.has(path))
        drafted().set(path, { stored: configValueAt(config, path) });
      pin(path, value);
    };
  }
  const cancelDraft = (path: string): void => {
    const started = drafted().get(path);
    if (!started || !writes.draftConfig) return;
    drafted().delete(path);
    mark(path, true);
    writes.draftConfig(path, started.stored);
  };
  const setRowAuto = (path: string, next: boolean, value: unknown): void => {
    if (given) {
      writes.setConfig(path, next ? AUTO : value);
      return;
    }
    drafted().delete(path);
    mark(path, next);
    // Pinning keeps whatever the row was showing, the same value the controlled
    // path writes back.
    if (!next) writes.setConfig(path, value);
  };
  if (given) return { setRowAuto, setConfig: writes.setConfig, draftConfig: writes.draftConfig };
  return { setRowAuto, setConfig, draftConfig, cancelDraft: draftConfig && cancelDraft };
}

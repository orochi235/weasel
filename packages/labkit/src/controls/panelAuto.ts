import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AUTO, isAuto } from '../config/auto';
import { startAutoPathsOf } from '../config/autoConfig';
import { applyConfigWrite, type ConfigWriteSchema } from '../config/configWrite';
import { type ConfigLeafSchema, configLeafAt, configLeaves } from '../config/leaves';
import { configValueAt, isConfigPathUnder } from '../config/path';
import type { ConfigPathWrite, ResolvedConfig } from '../config/types';

type Write = (path: string, value: unknown) => void;
type WriteAll = (writes: readonly ConfigPathWrite[]) => void;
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

/** What an edit's first draft at a path wrote over. */
interface DraftedOver {
  stored: unknown;
  auto: boolean;
}

/**
 * The drafts each open edit has made, by path, with what the first wrote over. A setting still pinned keeps its
 * own through a change of schema, as its field keeps the edit; one that began auto ends there, since the new schema
 * says afresh what is auto, and so does one the new schema has no leaf at.
 */
function useDraftedOver(schema: ConfigLeafSchema, shape: string): Map<string, DraftedOver> {
  const [drafts] = useState(() => new Map<string, DraftedOver>());
  const last = useRef(shape);
  // In a layout effect, so a field the schema dropped has put its own edit back as it unmounted.
  useLayoutEffect(() => {
    if (last.current === shape) return;
    last.current = shape;
    for (const [path, { auto }] of drafts) {
      if (auto || !configLeafAt(schema, path)) drafts.delete(path);
    }
  }, [shape, drafts, schema]);
  return drafts;
}

/**
 * The writes a panel's rows make, and what hands a row to its resolver or takes it back. An owner tracking
 * the set hears every edit as a write that pins, and a sentinel in a group's value (a reset) as unpinning that
 * leaf; a panel tracking its own does both here, as `applyConfigWrite` says. A draft pins too, so the row
 * follows the edit, and `cancelDraft`, run when an edit ends in a cancel, puts back the value stored before it and
 * takes back its pin. `shown` is what the panel shows, reports laid over, which an auto object a write pins is
 * seeded from.
 */
export function usePanelWrites(
  { given, auto, shape, setOwnAuto }: ReturnType<typeof usePanelAuto>,
  schema: ConfigWriteSchema,
  config: Record<string, unknown>,
  writes: { setConfig: Write; setConfigs?: WriteAll; draftConfig?: Write },
  shown?: unknown,
) {
  const drafts = useDraftedOver(schema, shape);
  const mark = (path: string, next: boolean): void =>
    setOwnAuto((prev) => {
      if (prev.has(path) === next) return prev;
      const now = new Set(prev);
      if (next) now.add(path);
      else now.delete(path);
      return now;
    });
  /** The write the owner hears for `value` at `path`, if any, with the panel's own auto set following it. */
  const pinned = (path: string, value: unknown): ConfigPathWrite | undefined => {
    if (given) return { path, value };
    // Folded into the latest set, not this render's: a reset of several leaves writes each in one event.
    setOwnAuto((prev) => {
      const { autoPaths } = applyConfigWrite(schema, config, [...prev], path, value);
      return autoPaths.length === prev.size && autoPaths.every((p) => prev.has(p))
        ? prev
        : new Set(autoPaths);
    });
    // A field written into an auto object pins the object from what it read while auto, so the whole object is
    // written; any other write stores what `value` holds, its sentinels read as what is held there.
    if (isAuto(value)) return undefined;
    const next = applyConfigWrite(schema, config, [...auto], path, value, shown).config;
    // A value holding nothing but sentinels writes nothing.
    if (next === config) return undefined;
    const at = [...auto].find((p) => p !== path && isConfigPathUnder(path, p)) ?? path;
    return { path: at, value: configValueAt(next, at) };
  };
  const pinning =
    (write: Write): Write =>
    (path, value) => {
      const to = pinned(path, value);
      if (to) write(to.path, to.value);
    };
  const settle = pinning(writes.setConfig);
  // A group's write settles every leaf under it, so it ends their drafts too.
  const endDrafts = (path: string): void => {
    for (const at of [...drafts.keys()]) if (isConfigPathUnder(at, path)) drafts.delete(at);
  };
  const setConfig: Write = (path, value) => {
    endDrafts(path);
    settle(path, value);
  };
  const writeAll = writes.setConfigs;
  const setConfigs: WriteAll | undefined =
    writeAll &&
    ((all) => {
      for (const { path } of all) endDrafts(path);
      const heard = all.flatMap(({ path, value }) => pinned(path, value) ?? []);
      if (heard.length > 0) writeAll(heard);
    });
  const draft = writes.draftConfig && pinning(writes.draftConfig);
  const draftConfig: Write | undefined =
    draft &&
    ((path, value) => {
      if (!drafts.has(path))
        drafts.set(path, { stored: configValueAt(config, path), auto: auto.has(path) });
      draft(path, value);
    });
  const cancelDraft =
    draft &&
    ((path: string): void => {
      const over = drafts.get(path);
      if (!over) return;
      drafts.delete(path);
      draft(path, over.stored);
      if (over.auto) draft(path, AUTO);
    });
  const setRowAuto = (path: string, next: boolean, value: unknown): void => {
    if (given) {
      setConfig(path, next ? AUTO : value);
      return;
    }
    drafts.delete(path);
    mark(path, next);
    // Pinning keeps whatever the row was showing, the same value the controlled
    // path writes back.
    if (!next) writes.setConfig(path, value);
  };
  // An owner tracking the set may know its panel by the writer an action is told, so it is told the owner's own.
  const actionConfig = given ? writes.setConfig : setConfig;
  return { setRowAuto, setConfig, setConfigs, actionConfig, draftConfig, cancelDraft };
}

import {
  AUTO,
  type LeafReading,
  type PrefGroup,
  type PrefLeaf,
  type PrefLeafStatus,
  type PrefSection,
  type PrefsSource,
  prefAutoValue,
  prefCanAuto,
  prefDecodedValue,
  prefLeafAt,
  prefValueOrDefault,
  resetPathOf,
  sourceResetPlan,
  sourceRootAt,
} from '@weasel-js/prefs';
import { type LeafContext, sourceLeafContext } from '@weasel-js/ui/components/PrefsSource';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { resolveAutoConfig } from '../config/autoConfig';
import { applyConfigWrite } from '../config/configWrite';
import { configValueAt, isConfigPathUnder, withConfigValueAt } from '../config/path';
import { isEncodedLeaf } from '../config/storedDefault';
import type { ConfigPathWrite, ResolvedConfig } from '../config/types';
import { isRowActive, isRowEnabled, isRowVisible } from '../config/visible';
import { autoRowValue, leafValueAt, siblingsAt } from './fields';

/** What the row at `path` shows of `config` while pinned: an encoded leaf's stored value read through its encoding. */
export function shownAt(config: Record<string, unknown>, path: string, leaf: PrefLeaf): unknown {
  if (!isEncodedLeaf(leaf)) return leafValueAt(config, path, leaf);
  return prefDecodedValue(leaf, configValueAt(config, path), siblingsAt(config, path));
}

/** What the row at `path` shows of `shown` while auto: the value in effect, an encoded leaf's read through its
 *  encoding, absent included. */
function autoShownAt(shown: Record<string, unknown>, path: string, leaf: PrefLeaf): unknown {
  const held = prefAutoValue(leaf, configValueAt(shown, path));
  if (!isEncodedLeaf(leaf)) return prefValueOrDefault(leaf, held);
  return prefDecodedValue(leaf, held, siblingsAt(shown, path));
}

/** What a lab's config source reads and writes. */
export interface LabConfigInput {
  resolved: ResolvedConfig;
  config: Record<string, unknown>;
  /** `config` with every auto path resolved: what an unpinned leaf shows. */
  shown: Record<string, unknown>;
  /** Writes one value, the `AUTO` sentinel included. */
  setConfig: (path: string, value: unknown) => void;
  /** Writes several values as one step. Absent, each is written by `setConfig`, and is a step of its own. */
  setConfigs?: (writes: readonly ConfigPathWrite[]) => void;
  /** Where the values an edit passes through go. Absent, a draft is written as `setConfig` writes. */
  draftConfig?: (path: string, value: unknown) => void;
  /** Puts back what an edit's drafts at `path` wrote over, run when the edit ends in a cancel. */
  cancelDraft?: (path: string) => void;
  /** The paths now unpinned. */
  auto?: ReadonlySet<string>;
  /** Unpins a leaf or pins it at `value`. Without it no leaf is auto here. */
  setRowAuto?: (path: string, next: boolean, value: unknown) => void;
  /** The schema the panel's aliases point into, which its conditions may read: `resolved.over` where absent. */
  over?: PrefGroup | PrefSection;
}

/** The schema `input`'s aliases point into: the one it names, else its resolved schema's own, as every condition
 *  helper defaults it. */
function overOf(
  input: Pick<LabConfigInput, 'resolved' | 'over'>,
): PrefGroup | PrefSection | undefined {
  return input.over ?? input.resolved.over;
}

/** What a lab's source reads from: its schemas, its values, and which rows can be auto. */
type LabReadInput = Pick<
  LabConfigInput,
  'resolved' | 'config' | 'shown' | 'auto' | 'setRowAuto' | 'over'
>;

/** How a lab's source finds a leaf and reads the row at a path: the value each row shows, its default where nothing
 *  holds one, an auto row's value in effect, and a path the lab's `over` holds. */
function labReading(input: LabReadInput) {
  const { resolved, config, shown, auto, setRowAuto } = input;
  const over = overOf(input);
  // An alias's target lives in `over`, found there where the panel's own schema holds nothing or only the alias.
  const rootOf = (path: string): PrefGroup | PrefSection =>
    sourceRootAt(resolved.group, over, path);
  const leafOf = (path: string): PrefLeaf | undefined => prefLeafAt(rootOf(path), path);
  const autoAt = (path: string, leaf = leafOf(path)): boolean | undefined => {
    if (!leaf || setRowAuto === undefined || !prefCanAuto(leaf)) return undefined;
    return auto?.has(path) ?? false;
  };
  const valueAt = (path: string, asked?: PrefLeaf): LeafReading => {
    const own = leafOf(path);
    const leaf = own && (asked ?? own);
    const unpinned = autoAt(path, leaf);
    const at = unpinned === undefined ? {} : { auto: unpinned };
    if (!leaf) {
      const value = configValueAt(config, path);
      return { value, mixed: false, each: [value], ...at };
    }
    const value = unpinned ? autoShownAt(shown, path, leaf) : shownAt(config, path, leaf);
    return { value, mixed: false, each: [value], ...at };
  };
  return { over, leafOf, autoAt, valueAt };
}

/** What a lab's panel shows at a path, as its source's `valueAt` reads it: what an action's `read` is told there. */
export function labReader(input: LabReadInput): (path: string) => unknown {
  const { valueAt } = labReading(input);
  return (path) => valueAt(path).value;
}

/** A source over a lab's config. A reset of several leaves under one path is one write of that path's value, so
 *  it is one undo step: the whole config's, at `''`, for a reset of the root. A target outside the path that one
 *  of its aliases shows is a write of its own, in one step with the rest through `setConfigs`. */
export function createLabConfigSource(input: LabConfigInput): PrefsSource {
  const { resolved, config, shown, setConfig, setConfigs, draftConfig, auto, setRowAuto } = input;
  const { over, leafOf, autoAt, valueAt } = labReading(input);
  const write = (path: string, value: unknown, options?: { draft?: boolean }): void =>
    (options?.draft === true && draftConfig ? draftConfig : setConfig)(path, value);
  const source: PrefsSource = {
    schema: resolved.group,
    ...(over ? { over } : {}),
    valueAt,
    write,
    update: (path, fn, options) => {
      const leaf = options?.leaf;
      const value = leaf ? valueAt(path, leaf).value : configValueAt(config, path);
      write(path, fn(value, siblingsAt(config, path)), options);
    },
    autoAt: (path) => autoAt(path),
    // What the row's own toggle hands setRowAuto: the value it draws in stored form, which an encoded leaf's
    // decoded reading is not.
    setAuto: (path, next) => {
      const leaf = leafOf(path);
      const unpinned = autoAt(path);
      if (!leaf || unpinned === undefined) return;
      setRowAuto?.(
        path,
        next,
        unpinned ? autoRowValue(leaf, shown, path) : leafValueAt(config, path, leaf),
      );
    },
    // Conditions read the values in effect, an auto setting's resolved one.
    stateAt: (path): PrefLeafStatus => ({
      enabled: isRowEnabled(resolved, path, shown, over),
      shown: isRowVisible(resolved, path, shown, true, over),
      active: isRowActive(resolved, path, shown, over),
    }),
    reset: (targets) => {
      const paths = targets.map(resetPathOf);
      const writes: ConfigPathWrite[] = [];
      // Targets outside every requested path, each written once however many aliases show it.
      const outside = new Map<string, unknown>();
      for (const target of targets) {
        const path = resetPathOf(target);
        const plan = sourceResetPlan(source, [target]);
        const under = plan.filter((w) => isConfigPathUnder(w.path, path));
        for (const w of plan) {
          if (!paths.some((p) => isConfigPathUnder(w.path, p)) && !outside.has(w.path))
            outside.set(w.path, w.value);
        }
        if (under.length === 0) continue;
        const planned = new Set(under.map((w) => w.path));
        // A group's value, the whole config's at the root, is written whole, and the write pins every leaf in it
        // holding no sentinel: one the reset leaves unpinned keeps it, a readout no reset reaches included.
        const kept = [...(auto ?? [])].filter(
          (p) => isConfigPathUnder(p, path) && !planned.has(p) && autoAt(p) === true,
        );
        const next = [...under, ...kept.map((p) => ({ path: p, value: AUTO }))].reduce(
          (at, w) => withConfigValueAt(at, w.path, w.value),
          config,
        );
        writes.push({ path, value: configValueAt(next, path) });
      }
      for (const [path, value] of outside) writes.push({ path, value });
      if (setConfigs && writes.length > 1) setConfigs(writes);
      else for (const { path, value } of writes) setConfig(path, value);
    },
  };
  return source;
}

/** Whether resetting `paths` would leave auto leaves whose resolvers read each other in a cycle, so resolving
 *  the config would throw out of the panel's render: the same check that withholds a row's auto toggle. */
export function resetCloses(input: LabConfigInput, paths: readonly string[]): boolean {
  const schema = { group: input.resolved.group, over: overOf(input), asker: input.resolved.asker };
  let config = input.config;
  let autoPaths: readonly string[] = [...(input.auto ?? [])];
  const setConfig = (path: string, value: unknown): void => {
    ({ config, autoPaths } = applyConfigWrite(schema, config, autoPaths, path, value));
  };
  createLabConfigSource({ ...input, setConfig, setConfigs: undefined }).reset(paths);
  try {
    resolveAutoConfig(input.resolved, config, new Set(autoPaths));
    return false;
  } catch {
    return true;
  }
}

/** {@link createLabConfigSource}, rebuilt only when what it reads changes. */
export function useLabConfigSource(input: LabConfigInput): PrefsSource {
  const {
    resolved,
    config,
    shown,
    setConfig,
    setConfigs,
    draftConfig,
    cancelDraft,
    auto,
    setRowAuto,
    over,
  } = input;
  return useMemo(
    () =>
      createLabConfigSource({
        resolved,
        config,
        shown,
        setConfig,
        setConfigs,
        draftConfig,
        cancelDraft,
        auto,
        setRowAuto,
        over,
      }),
    [
      resolved,
      config,
      shown,
      setConfig,
      setConfigs,
      draftConfig,
      cancelDraft,
      auto,
      setRowAuto,
      over,
    ],
  );
}

/** What a lab's row renderer is handed: the leaf as the config source reads it, with the row's own value, which
 *  is the auto value in effect while the leaf is unpinned. `setAuto` is absent where the row offers no toggle. */
export function labRowContext(
  input: LabConfigInput,
  path: string,
  pref: PrefLeaf,
  row: {
    value: unknown;
    changed: boolean;
    draft: ((value: unknown) => void) | undefined;
    error: ReactNode;
    disabled: boolean;
    fields: LeafContext['fields'];
  },
  setAuto: ((next: boolean) => void) | undefined,
): LeafContext {
  const { value, draft } = row;
  const cancel = input.cancelDraft && (() => input.cancelDraft?.(path));
  // Two updates in one event fold: the second reads what the first wrote, not this render's value.
  let latest = value;
  const siblings = siblingsAt(input.config, path);
  const write = (next: unknown): void => {
    latest = next;
    input.setConfig(path, next);
  };
  const send =
    draft &&
    ((next: unknown): void => {
      latest = next;
      draft(next);
    });
  return {
    ...sourceLeafContext(createLabConfigSource(input), path, pref),
    value,
    each: [value],
    values: input.config,
    changed: row.changed,
    setValue: write,
    update: (fn) => write(fn(latest, siblings)),
    ...(send
      ? { drafts: { setValue: send, update: (fn) => send(fn(latest, siblings)), cancel } }
      : {}),
    auto: (input.auto?.has(path) ?? false) && prefCanAuto(pref),
    setAuto: setAuto ?? (() => {}),
    fields: row.fields,
    disabled: row.disabled,
    error: row.error,
  };
}

import { type Context, createContext, type Dispatch, type SetStateAction } from 'react';
import { createKeyedEmitter, getOwn } from '@weasel-js/registry';
import { configKey } from '../protocol/messages';

type Args = Record<string, unknown>;

export interface LocalArg {
  overlay?: { value: unknown; covers: readonly string[]; resetTo?: string };
}

export type LocalArgs = Record<string, LocalArg>;

/** A config value in the form a local overlay records. */
export const coverOf = (value: unknown): string => configKey(value);

/** The frame-local values that still apply over `config`. */
export const appliedLocal = (local: LocalArgs, config: Args): Args =>
  Object.fromEntries(
    Object.entries(local)
      .filter(([key, entry]) => entry.overlay?.covers.includes(coverOf(getOwn(config, key))))
      .map(([key, entry]) => [key, entry.overlay?.value]),
  );

/** Each trial's frame-local args as its story last committed them, for what reads args outside the render. Trial
 *  `null` holds standalone renders. */
export interface LocalsHolder {
  current(trialId: string | null): LocalArgs;
  subscribe(trialId: string | null, listener: () => void): () => void;
  hasReadArgs(trialId: string | null): boolean;
  reportArgsUse(trialId: string | null, render: object): void;
  /** Records what `render` holds for `trialId`; a render gone from the page takes its args with it through `drop`. */
  report(trialId: string | null, render: object, local: LocalArgs): void;
  /** Forgets the args reported by `render`. */
  drop(trialId: string | null, render: object): void;
}

const NO_LOCALS: LocalArgs = {};

export function createLocalsHolder(trackArgsUse = false): LocalsHolder {
  const held = new Map<string | null, Map<object, LocalArgs>>();
  const readers = new Map<string | null, Set<object>>();
  const changed = createKeyedEmitter<string | null>();
  const current = (trialId: string | null): LocalArgs => Array.from(held.get(trialId)?.values() ?? []).at(-1) ?? NO_LOCALS;
  const replace = (trialId: string | null, render: object, local: LocalArgs) => {
    const before = current(trialId);
    const renders = held.get(trialId) ?? new Map<object, LocalArgs>();
    renders.delete(render);
    if (Object.keys(local).length > 0) renders.set(render, local);
    if (renders.size === 0) held.delete(trialId);
    else held.set(trialId, renders);
    return current(trialId) !== before;
  };
  return {
    current,
    subscribe: changed.subscribe,
    hasReadArgs: (trialId) => readers.has(trialId),
    reportArgsUse(trialId, render) {
      if (!trackArgsUse) return;
      const active = readers.get(trialId);
      if (active) active.add(render);
      else {
        readers.set(trialId, new Set([render]));
        changed.emit(trialId);
      }
    },
    report(trialId, render, local) {
      if (replace(trialId, render, local)) changed.emit(trialId);
    },
    drop(trialId, render) {
      const active = readers.get(trialId);
      const stoppedReading = active?.delete(render) && active.size === 0;
      if (stoppedReading) readers.delete(trialId);
      if (replace(trialId, render, NO_LOCALS) || stoppedReading) changed.emit(trialId);
    },
  };
}

/** The trial a story renders as: what it keeps in its frame answers that trial's panel. `null` outside a lab, and
 *  `'copy'` for a lens's copy of a trial, which answers for no one. */
export type StoryRole = { trialId: string | null } | 'copy';

export const StoryRoleContext: Context<StoryRole> = createContext<StoryRole>({ trialId: null });

export interface ArgsScope {
  /** The args the story renders with: its own, then config, then the frame-local ones that still apply. */
  args: Args;
  /** The trial's config as it stands. An `undefined` key means the story's own arg. */
  config: Args;
  defaults: Args;
  reportArgsUse: () => void;
  /** The story's own args, before config and the frame-local ones. */
  original: Args;
  /** What each key was sent that `config` has yet to answer, oldest first, as {@link coverOf} records it. */
  pending: Map<string, string[]>;
  encode: (key: string, value: unknown) => unknown;
  setConfig: (path: string, value: unknown) => void;
  /** Args a MessagePort would not deliver intact, kept in the frame because config crosses one. */
  setLocal: Dispatch<SetStateAction<LocalArgs>>;
}

export const ArgsContext: Context<ArgsScope | null> = createContext<ArgsScope | null>(null);

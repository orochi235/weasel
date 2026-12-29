import { createKeyedEmitter, getOwn } from '@weasel-js/registry';
import { configKey, type StoryGlobals } from '../protocol/messages';
import type { LocalsHolder } from './argsContext';

const empty: StoryGlobals = {};

export function createGlobalAnswers(locals: LocalsHolder, overrides: StoryGlobals) {
  const held = new Map<string | null, { globals: StoryGlobals; key: string }>();
  const versions = new Map<string | null, { local: unknown; global: unknown; readsArgs: boolean }>();
  const changed = createKeyedEmitter<string | null>();
  return {
    read(_config: unknown, key: string, trialId: string | null): unknown {
      return Object.hasOwn(overrides, key)
        ? getOwn(overrides, key)
        : getOwn(held.get(trialId)?.globals ?? empty, key);
    },
    setGlobals(trialId: string | null, globals: StoryGlobals | undefined) {
      const key = globals === undefined ? undefined : configKey(globals);
      if (key === held.get(trialId)?.key) return;
      if (globals === undefined) {
        held.delete(trialId);
        versions.delete(trialId);
      } else {
        held.set(trialId, { globals, key: key! });
      }
      changed.emit(trialId);
    },
    subscribe(trialId: string | null, listener: () => void) {
      const offLocal = locals.subscribe(trialId, listener);
      const offGlobals = changed.subscribe(trialId, listener);
      return () => { offLocal(); offGlobals(); };
    },
    version(trialId: string | null): unknown {
      const local = locals.current(trialId);
      const global = held.get(trialId);
      const readsArgs = locals.hasReadArgs(trialId);
      if (!global && !readsArgs) {
        versions.delete(trialId);
        return local;
      }
      const previous = versions.get(trialId);
      if (previous?.local === local && previous.global === global && previous.readsArgs === readsArgs) return previous;
      const next = { local, global, readsArgs };
      versions.set(trialId, next);
      return next;
    },
  };
}

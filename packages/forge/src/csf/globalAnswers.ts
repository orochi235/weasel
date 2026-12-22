import { createKeyedEmitter } from '@weasel-js/registry';
import { configKey, type StoryGlobals } from '../protocol/messages';
import type { LocalsHolder } from './argsContext';

const empty: StoryGlobals = {};

export function createGlobalAnswers(locals: LocalsHolder) {
  const held = new Map<string | null, { globals: StoryGlobals; key: string }>();
  const versions = new Map<string | null, { local: unknown; global: unknown }>();
  const changed = createKeyedEmitter<string | null>();
  return {
    current: (trialId: string | null) => held.get(trialId)?.globals ?? empty,
    set(trialId: string | null, globals: StoryGlobals | undefined) {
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
      if (!global) return local;
      const previous = versions.get(trialId);
      if (previous?.local === local && previous.global === global) return previous;
      const next = { local, global };
      versions.set(trialId, next);
      return next;
    },
  };
}

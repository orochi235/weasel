import { useCallback, useContext, useInsertionEffect, useLayoutEffect, useRef } from 'react';
import { ArgsContext, type ArgsScope, coverOf, type KeyWrite, type LocalArg, type LocalArgs } from '../argsContext';
import { isConfigArg } from '../configArg';
import { isPortSafe, sentReplacement } from '../portSafe';
import { getOwn, setOwn } from '@weasel-js/registry';

type Args = Record<string, unknown>;

const without = (local: LocalArgs, keys: string[]): LocalArgs =>
  Object.fromEntries(Object.entries(local).filter(([key]) => !keys.includes(key)));

/** The story's last write to `key` that the config does not include yet. */
function unanswered({ pending, writes }: ArgsScope, key: string): KeyWrite | undefined {
  const last = pending.get(key);
  return last && last.at > writes.taken() ? last : undefined;
}

/** Writes `key` to the trial's config, and gives the number to wait for, or null where the host counts none. */
function send({ pending, writes, setConfig }: ArgsScope, key: string, value: unknown): number | null {
  setConfig(key, value);
  const at = writes.sent();
  if (at <= writes.taken()) return null;
  pending.set(key, { at, value: coverOf(value) });
  return at;
}

/**
 * Storybook's `useArgs`, writing through the trial's config. Stands in for `storybook/preview-api`.
 * A value a MessagePort would not deliver intact, such as a function, a React element or a class
 * instance, stays in the frame, as does a clear without an explicit choice, and a key forge keeps for itself
 * (`$globals`), which the workshop does not take from a story.
 */
export function useArgs(): [
  Record<string, unknown>,
  (patch: Record<string, unknown>) => void,
  (argNames?: string[]) => void,
] {
  const scope = useContext(ArgsContext);
  if (!scope) throw new Error('useArgs must be called inside a CSF story loaded by forge');
  const { reportArgsUse } = scope;
  useLayoutEffect(() => { reportArgsUse(); }, [reportArgsUse]);
  const committed = useRef(scope);
  useInsertionEffect(() => { committed.current = scope; }, [scope]);
  const updateArgs = useCallback((patch: Args) => {
    const current = committed.current;
    const { encode, original, setLocal } = current;
    for (const [key, value] of Object.entries(patch)) {
      const encoded = encode(key, value);
      if (encoded !== undefined && isConfigArg(key) && isPortSafe(encoded)) {
        setLocal((prev) => Object.hasOwn(prev, key) ? without(prev, [key]) : prev);
        send(current, key, sentReplacement(encoded, getOwn(original, key)));
      } else {
        const last = unanswered(current, key);
        const next: LocalArg = { value, over: last?.value ?? coverOf(getOwn(current.config, key)), awaits: last?.at ?? null };
        setLocal((prev) => {
          const held = getOwn(prev, key);
          const same = held && !held.reset && Object.is(held.value, value) && held.over === next.over && held.awaits === next.awaits;
          return same ? prev : { ...prev, [key]: next };
        });
      }
    }
  }, []);
  const resetArgs = useCallback((argNames?: string[]) => {
    const current = committed.current;
    const { args, config, defaults, original, pending, setLocal } = current;
    const keys = argNames ?? [...new Set([
      ...Object.keys(defaults), ...Object.keys(args), ...Object.keys(config), ...pending.keys(),
    ])];
    const entries: LocalArgs = {};
    for (const key of keys) {
      if (!isConfigArg(key)) continue;
      const controlled = Object.hasOwn(defaults, key);
      const waiting = unanswered(current, key) !== undefined;
      if (!controlled && getOwn(config, key) === undefined && !waiting) continue;
      const awaits = send(current, key, controlled ? getOwn(defaults, key) : undefined);
      if (!controlled || waiting) {
        setOwn(entries, key, { value: getOwn(original, key), over: coverOf(getOwn(config, key)), awaits, reset: true });
      }
    }
    setLocal((prev) => ({ ...(argNames ? without(prev, keys) : {}), ...entries }));
  }, []);
  return [scope.args, updateArgs, resetArgs];
}

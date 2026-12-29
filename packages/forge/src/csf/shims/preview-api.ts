import { useCallback, useContext, useInsertionEffect, useLayoutEffect, useRef } from 'react';
import { ArgsContext, type ArgsScope, coverOf, type LocalArgs } from '../argsContext';
import { isConfigArg } from '../configArg';
import { isPortSafe, sentReplacement } from '../portSafe';
import { getOwn, setOwn } from '@weasel-js/registry';

type Args = Record<string, unknown>;

const without = (local: LocalArgs, keys: string[]): LocalArgs =>
  Object.fromEntries(Object.entries(local).filter(([key]) => !keys.includes(key)));

function cover({ config, pending }: ArgsScope, key: string): string[] {
  return [coverOf(getOwn(config, key)), ...(pending.get(key) ?? [])];
}

function send({ config, pending, setConfig }: ArgsScope, key: string, value: unknown): void {
  const writes = pending.get(key) ?? [];
  const next = coverOf(value);
  if ((writes.at(-1) ?? coverOf(getOwn(config, key))) !== next) pending.set(key, [...writes, next]);
  setConfig(key, value);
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
        const covers = cover(current, key);
        setLocal((prev) => {
          const held = getOwn(prev, key)?.overlay;
          if (held && held.resetTo === undefined && Object.is(held.value, value) &&
              held.covers.length === covers.length && held.covers.every((at, i) => at === covers.at(i))) return prev;
          return { ...prev, [key]: { overlay: { value, covers } } };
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
      if (!controlled && getOwn(config, key) === undefined && !pending.has(key)) continue;
      const covers = cover(current, key);
      const target = controlled ? getOwn(defaults, key) : undefined;
      if (!controlled || pending.has(key)) {
        setOwn(entries, key, { overlay: { value: getOwn(original, key), covers, resetTo: coverOf(target) } });
      }
      send(current, key, target);
    }
    setLocal((prev) => ({ ...(argNames ? without(prev, keys) : {}), ...entries }));
  }, []);
  return [scope.args, updateArgs, resetArgs];
}

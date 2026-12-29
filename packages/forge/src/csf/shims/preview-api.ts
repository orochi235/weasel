import { useContext } from 'react';
import { ArgsContext, coverOf, type LocalArgs } from '../argsContext';
import { isConfigArg } from '../configArg';
import { isPortSafe, sentReplacement } from '../portSafe';
import { getOwn, setOwn } from '@weasel-js/registry';

type Args = Record<string, unknown>;

const without = (local: LocalArgs, keys: string[]): LocalArgs =>
  Object.fromEntries(Object.entries(local).filter(([key]) => !keys.includes(key)));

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
  const { args, config, defaults, original, pending, committed, encode, setConfig, setLocal } = scope;
  const cover = (key: string) => [coverOf(getOwn(config, key)), ...(pending.get(key) ?? [])];
  const send = (key: string, value: unknown) => {
    const writes = pending.get(key) ?? [];
    const next = coverOf(value);
    // The trial drops a write of the value it holds, so no config would come back to answer it. Either config can be the
    // newer: this one in a layout effect, the committed one in a callback kept from an earlier render.
    const holds = writes.length > 0 ? writes.slice(-1) : [config, committed.current].map((at) => coverOf(getOwn(at, key)));
    if (holds.some((held) => held !== next)) pending.set(key, [...writes, next]);
    setConfig(key, value);
  };
  const updateArgs = (patch: Args) => {
    for (const [key, value] of Object.entries(patch)) {
      const encoded = encode(key, value);
      if (encoded !== undefined && isConfigArg(key) && isPortSafe(encoded)) {
        setLocal((prev) => Object.hasOwn(prev, key) ? without(prev, [key]) : prev);
        send(key, sentReplacement(encoded, getOwn(original, key)));
      } else {
        const overlay = { value, covers: cover(key) };
        setLocal((prev) => ({ ...prev, [key]: { ...getOwn(prev, key), overlay } }));
      }
    }
  };
  const resetArgs = (argNames?: string[]) => {
    const keys = argNames ?? [...new Set([
      ...Object.keys(defaults), ...Object.keys(args), ...Object.keys(config), ...pending.keys(),
    ])];
    const entries: LocalArgs = {};
    for (const key of keys) {
      if (!isConfigArg(key)) continue;
      const controlled = Object.hasOwn(defaults, key);
      if (!controlled && getOwn(config, key) === undefined && !pending.has(key)) continue;
      const covers = cover(key);
      const target = controlled ? getOwn(defaults, key) : undefined;
      if (!controlled || pending.has(key)) {
        setOwn(entries, key, { overlay: { value: getOwn(original, key), covers, resetTo: coverOf(target) } });
      }
      send(key, target);
    }
    setLocal((prev) => ({ ...(argNames ? without(prev, keys) : {}), ...entries }));
  };
  return [args, updateArgs, resetArgs];
}

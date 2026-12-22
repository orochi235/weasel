import { isConfigSegment } from '../../configSegment';
import { useContext } from 'react';
import { ArgsContext, coverOf, type LocalArgs } from '../argsContext';
import { isPortSafe } from '../portSafe';
import { isForgePath } from '../../shell/globals';
import { getOwn, setOwn } from '@weasel-js/registry';

type Args = Record<string, unknown>;

const isConfigArg = (key: string): boolean => isConfigSegment(key) && !isForgePath(key);

const without = (local: LocalArgs, keys: string[]): LocalArgs =>
  Object.fromEntries(Object.entries(local).filter(([key]) => !keys.includes(key)));

/**
 * Storybook's `useArgs`, writing through the trial's config. Stands in for `storybook/preview-api`.
 * A value a MessagePort would not deliver intact, such as a function, a React element or a class
 * instance, stays in the frame, as does an `undefined`, which clears the arg, and a key forge keeps for itself
 * (`$globals`), which the workshop does not take from a story.
 */
export function useArgs(): [
  Record<string, unknown>,
  (patch: Record<string, unknown>) => void,
  (argNames?: string[]) => void,
] {
  const scope = useContext(ArgsContext);
  if (!scope) throw new Error('useArgs must be called inside a CSF story loaded by forge');
  const { args, config, defaults, original, setConfig, setLocal } = scope;
  const updateArgs = (patch: Args) => {
    const sent: [string, unknown][] = [];
    const kept: LocalArgs = {};
    for (const [key, value] of Object.entries(patch)) {
      // A config `undefined` means the story's own arg, so a cleared arg stays in the frame, as Storybook drops it.
      if (value !== undefined && isConfigArg(key) && isPortSafe(value)) sent.push([key, value]);
      else setOwn(kept, key, { value, over: coverOf(getOwn(config, key)) });
    }
    setLocal((prev) => ({ ...without(prev, Object.keys(patch)), ...kept }));
    for (const [key, value] of sent) setConfig(key, value);
  };
  const resetArgs = (argNames?: string[]) => {
    const keys = argNames ?? [...new Set([...Object.keys(defaults), ...Object.keys(args), ...Object.keys(config)])];
    // A key with no control shows its original from the frame, so the render does not wait on the port.
    const overlay: LocalArgs = {};
    for (const key of keys) {
      if (!isConfigArg(key)) continue;
      if (Object.hasOwn(defaults, key)) {
        setConfig(key, getOwn(defaults, key));
        continue;
      }
      const current = getOwn(config, key);
      if (current === undefined) continue;
      setOwn(overlay, key, { value: getOwn(original, key), over: coverOf(current) });
      setConfig(key, undefined);
    }
    setLocal((prev) => ({ ...(argNames ? without(prev, keys) : {}), ...overlay }));
  };
  return [args, updateArgs, resetArgs];
}

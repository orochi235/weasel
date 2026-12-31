import { useMemo } from 'react';
import { PREF_ELSE, type PrefGroup, type PrefSection } from '@weasel-js/prefs';
import type { PrefsFormLayer, PrefsFormScope } from '@weasel-js/prefs/react';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { heldReason } from '../row/rowNotes';
import { scopeSchema } from '../schemaReads/scopeSchema';
import type { SplitOn } from '../split/splitRows';
import type { PrefPlaceProps } from './useFormNotes';

/** What a form bound to one scope, one layer, or both draws, and what it judges by. For a form bound to neither, what it was
 *  given. */
export interface FormPlace {
  /** The schema less what the scope and the layer leave out. */
  schema: PrefGroup;
  /** The schema the form's aliases point into, the same way. */
  over: PrefGroup | PrefSection;
  /** The values conditions read, and the option each selector is set to. */
  judged: unknown;
  canInherit: ((path: string) => boolean) | undefined;
  /** The option the whole form is on. */
  on: SplitOn | undefined;
  /** Names what an edit writes to: changes with the scope and the layer, and with nothing they follow. `undefined` for a
   *  form bound to neither. */
  target: string | undefined;
}

/** `held` with `value` at `keys`. */
function withAt(held: unknown, [key, ...rest]: readonly string[], value: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = isPlainObject(held) ? { ...held } : {};
  setOwn(out, key!, rest.length > 0 ? withAt(getOwn(out, key!), rest, value) : value);
  return out;
}

/** Everything {@link scopeSchema} reads of `scope` and `layer`, as text. */
const readOf = (scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined): string => JSON.stringify([
  scope && [scope.option !== undefined, [...scope.rows].map(([path, { held }]) => [path, held !== undefined])],
  layer && [...layer.rows].flatMap(([path, { held }]) => (held ? [[path, held.why, heldReason(layer, path)]] : [])),
]);

export function useFormPlace({ schema: given, over: givenOver, values, scope, layer, canInherit }: PrefPlaceProps & {
  schema: PrefGroup;
  over?: PrefGroup | PrefSection;
  values?: unknown;
  canInherit?: (path: string) => boolean;
}): FormPlace {
  // The rows are new at every edit, and the schema they leave is not: a new one restarts a drop in flight.
  const read = scope || layer ? readOf(scope, layer) : '';
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` is all that is read of the two
  const schema = useMemo(() => scopeSchema(given, scope, layer, givenOver), [given, givenOver, read]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  const over = useMemo(() => givenOver && scopeSchema(givenOver, scope, layer), [givenOver, read]);
  const selection = layer?.selection;
  const judged = useMemo(
    () => Object.entries(selection ?? {}).reduce((held: unknown, [path, option]) => withAt(held, path.split('.'), option), values),
    [values, selection],
  );
  const inherits = useMemo(() => {
    if (!scope && !layer) return canInherit;
    // Auto is the shared value's to say, and a held row takes no edit at all.
    return (path: string) => !(scope?.rows.has(path) && (scope.option !== undefined || scope.rows.get(path)!.held)) && !layer?.rows.get(path)?.held && canInherit?.(path) !== false;
  }, [scope, layer, canInherit]);
  const selector = scope?.selector;
  const option = scope?.option;
  const canEditAt = scope?.canEditAt;
  const on = useMemo(() => (selector === undefined ? undefined : { selector, option: option ?? PREF_ELSE, canEditAt }), [selector, option, canEditAt]);
  const target = scope || layer ? JSON.stringify([selector ?? null, option ?? null, layer?.name ?? null]) : undefined;
  return { schema, over: over ?? schema, judged, canInherit: inherits, on, target };
}

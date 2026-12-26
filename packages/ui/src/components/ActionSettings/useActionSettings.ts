import { useCallback, useLayoutEffect, useMemo, useReducer, useRef, useSyncExternalStore } from 'react';
import { deepEqual } from '@weasel-js/registry';
import { useLatest } from '@weasel-js/react';
import { actionSettingsParams, dynamicActionId, readActionSettings, type ActionItem } from '@weasel-js/routing';
import { actionScopeOf, useActionsRegistry, useOptionalDepRegistry } from '@weasel-js/routing/react';
import { itemDepsFor, subscribeItemDeps } from '../ActionBar/itemEnabled';
import type { PrefGroup } from '@weasel-js/prefs';

/** An action's settings form as a prefs form draws it. */
export interface ActionSettingsForm {
  schema: PrefGroup;
  values: Record<string, unknown>;
  mixed: ReadonlySet<string>;
  /** A prefs form's `onChange`: runs the action with the params the change makes, an ongoing one as one whole edit. */
  onChange: (path: string, value: unknown) => void;
}

/**
 * The settings form `item`'s action carries, kept current as its deps change,
 * or `null` for an action with none. Every surface drawing an action's
 * settings reads them here, so none works out values or params of its own.
 * Its values are read where `onChange` runs the action, the actions registry's active scope, and follow that scope's
 * deps and a switch to another scope.
 */
export function useActionSettings(item: ActionItem | undefined): ActionSettingsForm | null {
  const registry = useActionsRegistry();
  const depReg = useOptionalDepRegistry();
  const scope = actionScopeOf(registry);
  const action = item?.action;
  const settings = action?.settings;
  // The last read, handed back while a new one equals it, so the form's values keep their identity.
  const last = useRef<ReturnType<typeof readActionSettings>>(null);
  const fresh = (): ReturnType<typeof readActionSettings> => {
    if (!item || !action || !settings) return null;
    const next = readActionSettings(action, scope || depReg ? itemDepsFor(item, scope, depReg) : undefined);
    if (deepEqual(next, last.current)) return last.current;
    last.current = next;
    return next;
  };
  const freshRef = useLatest(fresh);
  // The store's snapshot counts the reads a dep change made differ, never a read itself: a value deepEqual cannot
  // match, such as a Date, would otherwise be a new snapshot at every check and render without end.
  const version = useRef(0);
  const subscribe = useCallback((notify: () => void) => {
    const changed = () => {
      const was = last.current;
      if (freshRef.current() === was) return;
      version.current += 1;
      notify();
    };
    const off = subscribeItemDeps(scope, depReg, registry, changed);
    // A dep published in the commit that rendered this, before it subscribed, is caught up here.
    changed();
    return off;
  }, [scope, depReg, registry, freshRef]);
  useSyncExternalStore(subscribe, () => version.current, () => version.current);
  const read = fresh();
  // A dep the commit of this render published reached no listener, since its source only changed what it answers.
  const [, recheck] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    const now = fresh();
    // Two reads in a row that differ hold a value deepEqual cannot match, and would draw again without end.
    if (now !== read && fresh() === now) recheck();
  });
  const state = useMemo(
    () => (read === null ? null : { values: read.values, mixed: new Set(read.mixed ?? []) }),
    [read],
  );
  const id = action?.id;
  const ongoing = action?.invoker?.timing === 'ongoing';
  const params = item?.params;
  const onChange = useCallback((path: string, value: unknown) => {
    if (!settings || id === undefined) return;
    const made = actionSettingsParams(settings, path, value, params);
    if (!made) return;
    // `trigger` never runs an ongoing action: one opened and committed at once is one run and one undo step.
    if (ongoing) registry?.begin(dynamicActionId(id), made)?.end('commit');
    else registry?.trigger(dynamicActionId(id), made);
  }, [registry, settings, id, ongoing, params]);
  return settings && state ? { schema: settings.schema, ...state, onChange } : null;
}

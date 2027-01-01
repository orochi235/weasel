import { useEffect, useRef, useState, type ReactNode } from 'react';
import { actionItems, dynamicActionId, type ActionItem } from '@weasel-js/routing';
import { actionScopeOf, useActionsRegistry } from '@weasel-js/routing/react';
import type { PrefAction, PrefsSource } from '@weasel-js/prefs';
import type { Grade } from '@weasel-js/theme';
import { resolveIcon } from '../../Icon/resolveIcon';
import { actionIcon } from '../../Icon/actionIcon';
import { actionShortcutText } from './actionShortcutText';
import { useActionStates } from '../../ActionBar/useActionStates';
import { reasonLabel } from '../../ActionBar/reasonLabels';
import { useRegisteredActions } from './registeredActions';
import { useActionSettings, type ActionSettingsForm } from '../../ActionSettings/useActionSettings';

/** What an action leaf's button is and does, on whatever surface draws it. */
export interface LeafAction {
  press: () => void;
  label: string;
  /** What it does, for a tooltip: the leaf's own description, else the registered entry's. */
  description: string | undefined;
  icon: ReactNode;
  /** The keys that fire it, for a tooltip. */
  shortcut: string | undefined;
  /** It cannot be pressed now: the action says so, a `run` is still going, the leaf fires nothing, or it is disabled. */
  disabled: boolean;
  /** Why the action says it cannot run, in words, when it says. */
  disabledReason: string | undefined;
  /** Held down. `undefined` for an action with no pressed state. */
  active: boolean | undefined;
  /** How serious pressing it is: the leaf's `grade`, else the registered entry's. */
  grade: Grade | undefined;
  /** The key the leaf names, where nothing registered answers to it. */
  missing: string | undefined;
  /** Show what pressing would do; absent for an action with no `preview`. */
  preview?: () => () => void;
  /** What `preview` shows, compared by value: where pressing runs, and which action with which params. */
  previewOf?: readonly unknown[];
  /** The form the action carries, which pressing opens in place of triggering it; `null` for none. */
  settings: ActionSettingsForm | null;
}

const NO_ITEMS: readonly ActionItem[] = Object.freeze([]);

/** A press of a `run` whose promise has not settled: the leaf it was, and which press. */
interface Pending { path: string; run: PrefAction['run']; name: string; identity: string | undefined; token: number }

/** What a `run` reads and writes through: the surface's {@link PrefsSource}. A standalone button without a source
 *  supplies neither value accessor. */
export type ActionSource = Pick<PrefsSource, 'valueAt' | 'write'>;

/**
 * An action leaf as a button: what pressing it does, and what it shows.
 *
 * A leaf naming an `action` fires that key on the `ActionsRegistry` above,
 * and takes the registered action's icon and shortcut where it has none of
 * its own. With no registry above, or a key the registry does not hold, the
 * button is dead and `missing` says which key. A leaf with only `run` calls
 * it, and is disabled while a promise it returned is pending; so is one with
 * neither, as a schema that has been through JSON, a schema editor's saved
 * draft say, holds where it dropped a `run`. `disabled` is
 * the leaf's own state on its surface: a failed `enableIf`, which the leaf's
 * `disabledReason` explains. `latched` is whether its `activeIf` holds there,
 * which a leaf with one is drawn pressed by, over the registered action's own
 * state. Its `shortcut` is shown over the registered action's. A `run` is told `source`'s values: the surface's.
 */
export function useLeafAction(
  leaf: PrefAction, path: string, disabled = false, latched = false, source?: ActionSource,
): LeafAction {
  const registry = useActionsRegistry();
  const all = useRegisteredActions();
  const key = leaf.action;
  const item = key === undefined ? undefined : all.flatMap(actionItems).find((i) => i.key === key);

  const shown = useActionStates(item ? [item] : NO_ITEMS)[0] ?? { disabled: false, active: undefined };
  const settings = useActionSettings(item);

  // Which press is still going: the action it was, by path and by its `run` or its name, so a replacement leaf at the
  // path is not held by it, while one rebuilt each render with an inline `run` still is.
  const [pending, setPending] = useState<readonly Pending[]>([]);
  const presses = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const label = leaf.label ?? (leaf.name !== '' ? leaf.name : (item?.label ?? ''));
  const icon = resolveIcon(leaf.icon, 16) ?? (item ? actionIcon(item.icon) : undefined);
  const own = leaf.activeIf !== undefined ? latched : undefined;
  const why = disabled ? leaf.disabledReason : undefined;
  const description = leaf.description || item?.description || undefined;

  if (key !== undefined) {
    return {
      press: () => {
        if (item) registry?.trigger(dynamicActionId(item.action.id), item.params);
      },
      label,
      description,
      icon,
      shortcut: leaf.shortcut ?? (item ? actionShortcutText(item) : undefined),
      disabled: disabled || item === undefined || shown.disabled,
      disabledReason: why ?? (item && shown.disabled && shown.disabledReason !== undefined ? reasonLabel(shown.disabledReason) : undefined),
      active: own ?? shown.active,
      grade: leaf.grade ?? item?.grade,
      missing: item ? undefined : key,
      settings,
      ...(item?.action.preview && registry
        ? {
            preview: () => registry.preview(dynamicActionId(item.action.id), item.params),
            previewOf: [actionScopeOf(registry)?.target() ?? registry, item.key, item.params],
          }
        : {}),
    };
  }
  return {
    press: () => {
      const out = leaf.run?.(source
        ? { path, read: (at) => source.valueAt(at).value, write: (at, value) => source.write(at, value) }
        : { path });
      if (typeof out?.then !== 'function') return;
      const token = ++presses.current;
      setPending((now) => [...now, { path, run: leaf.run, name: leaf.name, identity: leaf.identity, token }]);
      // Both arms: a rejection is the caller's to handle, and a derived promise left unhandled would raise it again.
      // A press clears only its own pending state, never a later one's.
      const done = (): void => {
        if (mounted.current) setPending((now) => now.filter((press) => press.token !== token));
      };
      out.then(done, done);
    },
    label,
    description,
    icon,
    shortcut: leaf.shortcut,
    disabled: disabled || leaf.run === undefined
      || pending.some((press) => press.path === path &&
        (press.identity !== undefined || leaf.identity !== undefined
          ? press.identity === leaf.identity
          : press.run === leaf.run || press.name === leaf.name)),
    disabledReason: why,
    active: own,
    grade: leaf.grade,
    missing: undefined,
    settings: null,
  };
}

import { useSyncExternalStore } from 'react';
import { actionShortcuts, checkEnabled, dynamicActionId, type Action } from '@weasel-js/routing';
import { formatShortcut } from '@weasel-js/gestures';
import type { IconSpec } from '@weasel-js/icons';
import { actionScopeOf, useActionsRegistry } from '@weasel-js/routing/react';
import { ActionButton as BarButton } from '@weasel-js/ui/components/ActionButton';
import { actionIcon } from '@weasel-js/ui/components/Icon';

const NONE: readonly Action[] = [];
const noSubscribe = () => () => {};
const none = () => NONE;

interface ActionButtonProps {
  /** The action's id. A prop is an id known only at run time, so its params go unchecked. */
  id: string;
  /** What a click passes the action, as a key binding's params would. */
  params?: Readonly<Record<string, unknown>>;
  /** The button's name, in place of the action's own label. */
  label?: string;
  /** The button's glyph, in place of the action's own. */
  icon?: IconSpec;
}

/** A button for the action registered under `id`: its glyph, named by its label in a tooltip with its key, or the
 *  label itself for an action with no glyph. It is disabled while `enabled` refuses, with the refusal's reason in
 *  the tooltip instead, and a click runs the action through the registry. */
export function ActionButton({ id, params, label, icon }: ActionButtonProps) {
  const registry = useActionsRegistry();
  // Re-render when an action is registered or released, so the button finds the one it names.
  const actions = useSyncExternalStore(registry?.subscribe ?? noSubscribe, registry?.list ?? none);
  const action = actions.find((a) => a.id === id);
  // Asked where `trigger` runs it: the registry's active scope, with the deps it has there.
  const scope = actionScopeOf(registry);
  const state = action && scope?.eligibleNow(action)
    ? checkEnabled(action, scope.depsOf(action), undefined, params)
    : { enabled: false, reason: undefined };
  // --8<-- [start:shortcut]
  const text = label ?? action?.label ?? id;
  // The key is read back from the action's own bindings, never written down twice; with params, only a key that
  // passes them, so "Nudge right 10" shows Shift+Right.
  const shortcut = action && formatShortcut(actionShortcuts(action, params, 'key')[0]);
  return (
    <BarButton
      label={text} icon={actionIcon(icon ?? action?.icon)} shortcut={shortcut}
      disabled={!state.enabled} disabledReason={state.reason}
      onPress={() => registry?.trigger(dynamicActionId(id), params)}
    />
  );
}
// --8<-- [end:shortcut]

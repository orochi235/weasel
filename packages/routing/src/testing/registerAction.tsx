import type { Action } from '../interactions/actions/action';
import { useAction } from '../interactions/actions/ActionsProvider';

/** Registers `action` with the enclosing `<ActionsProvider>` while mounted, and renders nothing. */
export function RegisterAction({ action }: { action: Action }): null {
  useAction(action);
  return null;
}

/** A {@link RegisterAction} for each of `actions`. */
export function RegisterActions({ actions }: { actions: readonly Action[] }) {
  const occurrences = new Map<string, number>();
  return actions.map((action) => {
    const occurrence = occurrences.get(action.id) ?? 0;
    occurrences.set(action.id, occurrence + 1);
    return <RegisterAction key={`${action.id}:${occurrence}`} action={action} />;
  });
}

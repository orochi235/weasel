import { useEffect, useMemo, useRef } from 'react';
import { useActionsRegistry } from './ActionsProvider';
import type { ActionsRegistry, UiOngoingControl } from './registry';
import type { InvokeParams } from './actionIds';
import { useLatest } from '@weasel-js/react';

/**
 * One UI control's hold on an ongoing action — the handle a color picker, a
 * slider or a swatch drives the action through, the way a drag drives one
 * through a gesture.
 *
 * - `input(params)` opens the action on the first call and moves it on every
 *   later one: the live preview. Returns whether an edit is open after the
 *   call, `false` when no action is reachable or the action refused to open,
 *   so a control draws the input only where an action took it.
 * - `commit(params?)` moves it to `params`, if given, and ends it as one
 *   undoable edit. With nothing open, a commit carrying params is a whole edit
 *   on its own — a click on a swatch, a switch of paint kind.
 * - `cancel()` ends an open edit without keeping it.
 *
 * An edit the dispatcher ended first — a tool switch, Escape, another control
 * committing the same action — counts as not open: the next `input` opens a
 * new one.
 *
 * All three are no-ops when no action is reachable, so a control renders the
 * same with or without a canvas in scope.
 */
export interface OngoingAction<P = Record<string, unknown>> {
  input(params: P): boolean;
  commit(params?: P): void;
  cancel(): void;
}

/**
 * Drive the ongoing action `actionId` from a UI control: {@link OngoingAction}.
 *
 * An edit left open when the control unmounts, or when `actionId` changes, is
 * committed — it is what the user was looking at when the control went away.
 * On unmount that happens a microtask later.
 * The returned object is stable for the life of the component. Its params are
 * typed by `actionId` as `ActionsRegistry.begin`'s are.
 */
export function useOngoingAction<Id extends string>(actionId: Id): OngoingAction<InvokeParams<Id>> {
  const reg = useActionsRegistry();
  const regRef = useLatest<ActionsRegistry | null>(reg);
  const idRef = useLatest(actionId);
  const ctrlRef = useRef<{ id: string; reg: ActionsRegistry; ctrl: UiOngoingControl<InvokeParams<Id>> } | null>(null);

  const { edit, endFor } = useMemo(() => {
    /** End the open edit, if it was opened on `id` (on any action when `id` is omitted). */
    const endFor = (reason: 'commit' | 'cancel', id?: string): void => {
      const open = ctrlRef.current;
      if (!open || (id !== undefined && open.id !== id)) return;
      ctrlRef.current = null;
      open.ctrl.end(reason);
    };
    /** Move the open edit to `params`, or open one there: the dispatcher may
     *  have ended the one this control held, and one opened on an earlier id
     *  or in an earlier registry is committed rather than handed the new action's params. */
    const drive = (params: InvokeParams<Id>): boolean => {
      const id = idRef.current;
      const reg = regRef.current;
      const open = ctrlRef.current;
      if (open?.ctrl.active && open.id === id && open.reg === reg) {
        open.ctrl.update(params);
        return open.ctrl.active;
      }
      if (open?.ctrl.active) endFor('commit');
      const ctrl = reg?.begin(id, params) ?? null;
      ctrlRef.current = ctrl && reg ? { id, reg, ctrl } : null;
      return ctrl?.active ?? false;
    };
    const edit: OngoingAction<InvokeParams<Id>> = {
      input: drive,
      commit(params) {
        if (params !== undefined) drive(params);
        endFor('commit');
      },
      cancel() {
        endFor('cancel');
      },
    };
    return { edit, endFor };
  }, [regRef, idRef]);

  // The commit waits a microtask so that StrictMode's rehearsal unmount, which
  // remounts with the same id before then, does not end an edit opened in an effect.
  const leaving = useRef<string | null>(null);
  useEffect(() => {
    const left = leaving.current;
    leaving.current = null;
    if (left !== null && left !== actionId) endFor('commit', left);
    return () => {
      leaving.current = actionId;
      queueMicrotask(() => {
        if (leaving.current !== actionId) return;
        leaving.current = null;
        endFor('commit');
      });
    };
  }, [endFor, actionId]);

  return edit;
}

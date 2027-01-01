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
 * - `input(params?)` opens the action on the first call and moves it on every
 *   later one: the live preview. Returns whether an edit is open after the
 *   call, `false` when no action is reachable or the action refused to open,
 *   so a control draws the input only where an action took it.
 * - `commit(params?)` moves it to `params`, if given, and ends it as one
 *   undoable edit. With nothing open, a commit carrying params is a whole edit
 *   on its own — a click on a swatch, a switch of paint kind. For a parameterless edit, call `input()` then `commit()`.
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
  input(params?: P): boolean;
  commit(params?: P): void;
  cancel(): void;
}

/** Options for {@link useOngoingAction}. */
export interface OngoingActionOptions {
  /** The open edit ended by something other than this handle: the dispatcher (Escape, a tool switch), or another
   *  control beginning the same action. */
  onEnded?(): void;
}

/** What a control's edit is opened on: an action, in the registry in scope. */
interface Source { id: string; reg: ActionsRegistry | null }

const sameSource = (a: Source, b: Source): boolean => a.id === b.id && a.reg === b.reg;

/**
 * Drive the ongoing action `actionId` from a UI control: {@link OngoingAction}.
 *
 * An edit left open when the control unmounts, or when `actionId` or the
 * actions registry in scope changes, is committed — it is what the user was
 * looking at when the control went away.
 * On unmount that happens a microtask later.
 * The returned object is stable for the life of the component. Its params are
 * typed by `actionId` as `ActionsRegistry.begin`'s are.
 */
export function useOngoingAction<Id extends string>(
  actionId: Id, opts: OngoingActionOptions = {},
): OngoingAction<InvokeParams<Id>> {
  const reg = useActionsRegistry();
  const regRef = useLatest<ActionsRegistry | null>(reg);
  const idRef = useLatest(actionId);
  const onEnded = useLatest(opts.onEnded);
  const ctrlRef = useRef<(Source & { ctrl: UiOngoingControl<InvokeParams<Id>> }) | null>(null);

  const { edit, endFor } = useMemo(() => {
    /** End the open edit, if it was opened on `from` (on anything when `from` is omitted). */
    const endFor = (reason: 'commit' | 'cancel', from?: Source): void => {
      const open = ctrlRef.current;
      if (!open || (from && !sameSource(open, from))) return;
      ctrlRef.current = null;
      open.ctrl.end(reason);
    };
    /** Move the open edit to `params`, or open one there: the dispatcher may
     *  have ended the one this control held, and one opened on an earlier id
     *  or in an earlier registry is committed rather than handed the new action's params. */
    const drive = (params: InvokeParams<Id> | undefined): UiOngoingControl<InvokeParams<Id>> | null => {
      const now: Source = { id: idRef.current, reg: regRef.current };
      const open = ctrlRef.current;
      if (open?.ctrl.active && sameSource(open, now)) {
        open.ctrl.update(params);
        return open.ctrl;
      }
      if (open?.ctrl.active) {
        endFor('commit');
        if (ctrlRef.current?.ctrl.active) return null;
      }
      const ctrl = now.reg?.begin(now.id as Id, params) ?? null;
      if (!ctrl?.active) return null;
      ctrlRef.current = { ...now, ctrl };
      ctrl.onEnded(() => {
        // This handle's own endings let go of the control first.
        if (ctrlRef.current?.ctrl !== ctrl) return;
        ctrlRef.current = null;
        onEnded.current?.();
      });
      return ctrl;
    };
    const edit: OngoingAction<InvokeParams<Id>> = {
      input(params) {
        drive(params);
        return ctrlRef.current?.ctrl.active ?? false;
      },
      commit(params) {
        const ctrl = params === undefined ? ctrlRef.current?.ctrl : drive(params);
        if (ctrl?.active && ctrlRef.current?.ctrl === ctrl) endFor('commit');
      },
      cancel() {
        endFor('cancel');
      },
    };
    return { edit, endFor };
  }, [regRef, idRef, onEnded]);

  // The commit waits a microtask so that StrictMode's rehearsal unmount, which
  // remounts on the same source before then, does not end an edit opened in an effect.
  const leaving = useRef<Source | null>(null);
  useEffect(() => {
    const here: Source = { id: actionId, reg };
    const left = leaving.current;
    leaving.current = null;
    if (left && !sameSource(left, here)) endFor('commit', left);
    return () => {
      leaving.current = here;
      queueMicrotask(() => {
        if (leaving.current !== here) return;
        leaving.current = null;
        endFor('commit');
      });
    };
  }, [endFor, actionId, reg]);

  return edit;
}

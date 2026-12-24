import { useInsertionEffect, useState } from 'react';
import { setOwn } from '@weasel-js/registry';
import type { ControlAccess } from '@weasel-js/ui-logic';

type Callback = (...args: unknown[]) => unknown;

/** Which of a control's callbacks are not edits. Any other `on…` function is one, so a new callback is refused until
 *  it is named here. */
export interface CallbackRoles<P> {
  /** Only choose or look, such as a selection or a fold: refused while disabled, and called while read-only. */
  looks?: readonly (keyof P)[];
  /** Called whatever the hold: a hover, or one whose nested control refuses for itself. */
  free?: readonly (keyof P)[];
}

/** `given` with each of its callbacks refused as the hold asks, read as they are called. Once per hold and render. */
export type HeldCallbacks = <P extends object>(given: P, roles?: CallbackRoles<P>) => P;

const CALLBACK = /^on[A-Z]/;
const PREVIEW = /^(on\w*)Input$/;
const COMMIT = /^(on\w*)Change$/;
const CANCEL = /^on\w*Cancel$/;
/** A cancel whose owner puts the start back itself, so no putback is sent ahead of it. */
const ROLLBACK = /^on\w*Rollback$/;

/**
 * Refuses a control's callbacks while it is held. An edit that had previewed when the hold began still ends: what its
 * control puts back goes to the preview callback with the cancel that follows it, and nothing else does. With no cancel
 * callback to wait for, the first held preview is taken for the putback. A release that was already being reported when
 * the hold began, from inside its own preview callback, still reports its commit.
 */
export function createCallbackGate(): { hold(state: ControlAccess['state']): void; callbacks: HeldCallbacks } {
  let state: ControlAccess['state'] = 'enabled';
  /** The edits previewed and not yet ended, each by its callbacks' shared stem: `on`, `onRange`. */
  const previewing = new Set<string>();
  /** The stems whose preview callback is running, innermost last. */
  const running: string[] = [];
  /** Those a hold began inside of: until this turn ends, their commit is the rest of a release made before the hold. */
  const releasing = new Set<string>();
  let putback: (() => void) | null = null;
  let onCancel: Callback | undefined;
  const made = new Map<string, { raw: Callback; role: string; gated: Callback }>();

  const canceling = (raw: Callback): Callback => (...args) => {
    const back = putback;
    putback = null;
    previewing.clear();
    releasing.clear();
    try {
      back?.();
    } finally {
      raw(...args);
    }
  };
  const editing = (name: string, raw: Callback): Callback => {
    const preview = PREVIEW.exec(name)?.[1];
    const commit = COMMIT.exec(name)?.[1];
    return (...args) => {
      if (state === 'enabled') {
        if (preview !== undefined) previewing.add(preview);
        if (commit !== undefined) previewing.delete(commit);
        putback = null;
        if (preview === undefined) return raw(...args);
        running.push(preview);
        try {
          return raw(...args);
        } finally {
          running.pop();
        }
      }
      if (commit !== undefined && releasing.delete(commit)) {
        previewing.delete(commit);
        putback = null;
        return raw(...args);
      }
      if (preview !== undefined) releasing.delete(preview);
      if (preview !== undefined && previewing.has(preview)) {
        if (onCancel) putback = () => { raw(...args); };
        else {
          previewing.delete(preview);
          raw(...args);
        }
      } else if (commit !== undefined && previewing.delete(commit)) {
        putback = null;
        onCancel?.();
      }
      return undefined;
    };
  };
  const looking = (raw: Callback): Callback => (...args) => (state === 'disabled' ? undefined : raw(...args));

  const callbacks: HeldCallbacks = (given, { looks = [], free = [] } = {}) => {
    const out: Record<string, unknown> = Object.assign<Record<string, unknown>, object>({}, given);
    onCancel = undefined;
    const gone = new Set(made.keys());
    for (const [name, raw] of Object.entries(given) as [string, unknown][]) {
      if (typeof raw !== 'function' || !CALLBACK.test(name) || (free as readonly string[]).includes(name)) continue;
      gone.delete(name);
      const call = raw as Callback;
      const role = CANCEL.test(name) || ROLLBACK.test(name) ? 'cancel' : (looks as readonly string[]).includes(name) ? 'look' : 'edit';
      if (CANCEL.test(name)) onCancel = call;
      let entry = made.get(name);
      // Kept while the caller's own function is, so what depends on its identity does not see a new one each render.
      if (entry?.raw !== call || entry.role !== role) {
        entry = { raw: call, role, gated: role === 'cancel' ? canceling(call) : role === 'look' ? looking(call) : editing(name, call) };
        made.set(name, entry);
      }
      setOwn(out, name, entry.gated);
    }
    // What a callback no longer given closes over must not be kept for as long as the control is.
    for (const name of gone) made.delete(name);
    return out as typeof given;
  };
  const hold = (next: ControlAccess['state']): void => {
    if (next === 'enabled') releasing.clear();
    else if (state === 'enabled' && running.length > 0) {
      for (const stem of running) releasing.add(stem);
      queueMicrotask(() => releasing.clear());
    }
    state = next;
  };
  return { hold, callbacks };
}

/** The callbacks of a control held by `access`, each refused in the one place it is called through. */
export function useHeldCallbacks(access: ControlAccess): HeldCallbacks {
  const [gate] = useState(createCallbackGate);
  // Ahead of any layout effect, in which an edit this hold cuts off puts itself back.
  useInsertionEffect(() => { gate.hold(access.state); });
  return gate.callbacks;
}

/**
 * Ongoing handles a UI control drives instead of a gesture: a slider scrubbing
 * a value opens one, updates it, and ends it. They sit in flight beside the
 * gestures', so an overlay or a cancel-all treats both alike.
 */
import type { Action } from '../actions/action';
import type { ActionDeps, OngoingHandle } from '../actions/invoker';
import type { UiOngoingControl, UiOngoingStart } from './dispatcherApi';
import { uiGestureId } from './gestureIds';
import { isEmptyOngoingHandle, type InFlightGestures } from './inFlightGestures';
import { uiInvocationCtx } from './invocationCtx';

export interface UiOngoing {
  begin(actionId: string, deps: ActionDeps, params?: Record<string, unknown>, action?: Action, admit?: () => UiOngoingStart | null): UiOngoingControl | null;
  /** Forget which action each handle belongs to, once every UI handle has been taken out of flight, and cancel a
   *  handle a `start` running now returns. */
  clear(): void;
}

/** Cancel a handle that never went in flight, logging a throw from its `onEnd`. */
function cancelQuietly(actionId: string, handle: OngoingHandle, deps: ActionDeps): void {
  try { handle.onEnd?.(uiInvocationCtx(deps), 'cancel'); }
  catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onEnd`, e); }
}

export function createUiOngoing(
  inFlight: InFlightGestures,
  notify: () => void,
  getAction: ((id: string) => Action | undefined) | undefined,
): UiOngoing {
  let seq = 0;
  /** Bumped by each {@link UiOngoing.clear}, so a `start` that ended every UI handle is seen; an input-only teardown
   *  (`cancelAll` with `keepUi`) leaves it, as it leaves a UI handle already in flight. */
  let endings = 0;
  /** actionId → that action's handle in flight and the deps it began with, so a second `begin` for the action
   *  commits the first in its own scope. */
  const byAction = new Map<string, { gestureId: string; deps: ActionDeps }>();

  function commitPrior(actionId: string): void {
    const prev = byAction.get(actionId);
    if (prev === undefined) return;
    // Out of flight before its `onEnd` runs, as a gesture's is.
    const prevHandle = inFlight.take(prev.gestureId);
    byAction.delete(actionId);
    if (prevHandle?.onEnd) {
      try { prevHandle.onEnd(uiInvocationCtx(prev.deps), 'commit'); }
      catch (e) { console.error(`weasel dispatcher: prior UI handle for "${actionId}" threw on auto-commit`, e); }
    }
    notify();
  }

  function control(actionId: string, gestureId: string, handle: OngoingHandle, deps: ActionDeps): UiOngoingControl {
    let ended = false;
    // The dispatcher can end this handle without the control knowing —
    // `cancelAll` on tool switch, Escape, or unmount. Absence from the
    // in-flight handles is that signal; without it a later `end()` would
    // run `onEnd` a second time and commit over an already-canceled gesture.
    const live = (): boolean => !ended && inFlight.handles.get(gestureId) === handle;
    return {
      gestureId,
      get active() { return live(); },
      update(nextParams) {
        if (!live()) return;
        if (!handle.onMove) return;
        try { handle.onMove(uiInvocationCtx(deps, nextParams)); }
        catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onMove`, e); }
        notify();
      },
      end(reason) {
        if (!live()) { ended = true; return; }
        ended = true;
        inFlight.take(gestureId);
        if (byAction.get(actionId)?.gestureId === gestureId) byAction.delete(actionId);
        if (handle.onEnd) {
          try { handle.onEnd(uiInvocationCtx(deps), reason); }
          catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onEnd`, e); }
        }
        notify();
      },
    };
  }

  return {
    begin(actionId, givenDeps, params, given, admit) {
      if (!given && !getAction) {
        console.warn('weasel dispatcher: beginUiOngoing called but no getAction was provided to createDispatcher');
        return null;
      }
      const asked = given ?? getAction?.(actionId);
      if (asked?.invoker?.timing !== 'ongoing') return null;
      const before = endings;
      commitPrior(actionId);
      // The prior handle's commit ended every UI handle, this one's start among them.
      if (endings !== before) return null;
      const admitted = admit ? admit() : { action: asked, deps: givenDeps };
      if (admitted?.action.invoker?.timing !== 'ongoing') return null;
      const { action, deps } = admitted;
      const { invoker } = admitted.action;

      const gestureId = uiGestureId(actionId, ++seq);
      let handle: OngoingHandle;
      try {
        // Params go through both `ctx.params` (the UI-driven channel) and
        // `BindingOptions.params` (the gesture-driven channel).
        // `ctx.params` is set even when empty: it is what marks the start as UI-driven.
        handle = invoker.start(uiInvocationCtx(deps, params ?? {}), { params });
      } catch (e) {
        console.error(`weasel dispatcher: action "${actionId}" threw on start`, e);
        return null;
      }
      if (isEmptyOngoingHandle(handle)) return null;
      if (endings !== before) {
        // `start` ended every UI handle, and nothing would end what it returned.
        cancelQuietly(actionId, handle, deps);
        return null;
      }
      // One handle per action: one a reentrant `begin` opened during `start` is committed, not orphaned.
      commitPrior(actionId);
      if (endings !== before) {
        cancelQuietly(actionId, handle, deps);
        return null;
      }

      let open: boolean;
      try {
        open = inFlight.open(gestureId, handle, null, { action, params: () => params });
      } catch (e) {
        console.error(`weasel dispatcher: action "${actionId}" threw on subscribe`, e);
        cancelQuietly(actionId, handle, deps);
        return null;
      }
      // A listener its subscription told at once canceled it, and ended it.
      if (!open) return null;
      byAction.set(actionId, { gestureId, deps });
      notify();
      return control(actionId, gestureId, handle, deps);
    },
    clear: () => {
      byAction.clear();
      endings++;
    },
  };
}

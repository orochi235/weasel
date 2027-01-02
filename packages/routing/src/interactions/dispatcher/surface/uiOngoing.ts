/**
 * Ongoing handles a UI control drives instead of a gesture: a slider scrubbing
 * a value opens one, updates it, and ends it. They sit in flight beside the
 * gestures', so an overlay or a cancel-all treats both alike.
 */
import { createKeyedEmitter } from '@weasel-js/registry';
import type { Action } from '../../actions/action';
import type { ActionDeps, OngoingHandle, OngoingInvoker } from '../../actions/invoker';
import { withResolvedParams } from '../../actions/tuning';
import type { UiOngoingControl, UiOngoingStart } from '../contract/dispatcherApi';
import { uiGestureId } from './gestureIds';
import { isEmptyOngoingHandle, type InFlightGestures } from '../running/inFlightGestures';
import { uiInvocationCtx, withUiSourceParams } from '../running/invocationCtx';

export interface UiOngoing {
  begin(actionId: string, deps: ActionDeps, params?: Record<string, unknown>, action?: Action, admit?: (committed: boolean) => UiOngoingStart | null): UiOngoingControl | null;
  /** Forget which action each handle belongs to, once every UI handle has been taken out of flight, and cancel a
   *  handle a `start` running now returns. */
  clear(): void;
}

/** Cancel a handle that never went in flight, logging a throw from its `onEnd`. */
function cancelQuietly(actionId: string, handle: OngoingHandle, deps: ActionDeps): void {
  try { handle.onEnd?.(uiInvocationCtx(deps), 'cancel'); }
  catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onEnd`, e); }
}

function startUiHandle(
  invoker: OngoingInvoker, actionId: string, deps: ActionDeps,
  given: Record<string, unknown> | undefined, snapshot = given,
): OngoingHandle | undefined {
  let starting = snapshot;
  // The snapshot is the start's alone: a later read of the params resolves them afresh.
  const opts = snapshot === given ? { params: given } : { params: () => starting ?? given ?? {} };
  try {
    // Even empty context params distinguish UI-driven starts from gesture-driven ones.
    return invoker.start(withUiSourceParams(uiInvocationCtx(deps, snapshot ?? {}), given), opts);
  } catch (e) {
    console.error(`weasel dispatcher: action "${actionId}" threw on start`, e);
    return undefined;
  } finally {
    starting = undefined;
  }
}

function startAdmitted(
  actionId: string, admitted: UiOngoingStart, invoker: OngoingInvoker, params: Record<string, unknown> | undefined,
): OngoingHandle | undefined {
  const { action, deps, startParams } = admitted;
  if (startParams === undefined) return startUiHandle(invoker, actionId, deps, params);
  return withResolvedParams(action, startParams, () => startUiHandle(invoker, actionId, deps, params, startParams));
}

export function createUiOngoing(
  inFlight: InFlightGestures,
  notify: () => void,
  boundary: <T>(step: () => T) => T,
  getAction: ((id: string) => Action | undefined) | undefined,
): UiOngoing {
  let seq = 0;
  const endedListeners = createKeyedEmitter<string>();
  /** actionId → whichever begin of it is latest, from before its handle starts until that ends, and the deps it began
   *  with. Written ahead of any code that can begin the action again, so such a begin finds the one it displaces, and
   *  the displaced one, no longer named here, gives up. */
  const byAction = new Map<string, { gestureId: string; deps: ActionDeps }>();
  const owns = (actionId: string, gestureId: string): boolean => byAction.get(actionId)?.gestureId === gestureId;
  const release = (actionId: string, gestureId: string): void => {
    if (owns(actionId, gestureId)) byAction.delete(actionId);
  };

  /** Give the action to `gestureId`, committing the handle in flight that had it, in that handle's own scope. */
  function claim(actionId: string, gestureId: string, deps: ActionDeps): boolean {
    const prev = byAction.get(actionId);
    byAction.set(actionId, { gestureId, deps });
    // Out of flight before its `onEnd` runs, as a gesture's is.
    const prevHandle = prev && inFlight.take(prev.gestureId);
    if (!prevHandle) return false;
    try { prevHandle.onEnd?.(uiInvocationCtx(prev.deps), 'commit'); }
    catch (e) { console.error(`weasel dispatcher: prior UI handle for "${actionId}" threw on auto-commit`, e); }
    notify();
    return true;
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
      update: (nextParams) => boundary(() => {
        if (!live()) return;
        if (!handle.onMove) return;
        try { handle.onMove(uiInvocationCtx(deps, nextParams)); }
        catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onMove`, e); }
        notify();
      }),
      end: (reason) => boundary(() => {
        if (!live()) { ended = true; return; }
        ended = true;
        release(actionId, gestureId);
        inFlight.take(gestureId);
        if (handle.onEnd) {
          try { handle.onEnd(uiInvocationCtx(deps), reason); }
          catch (e) { console.error(`weasel dispatcher: action "${actionId}" threw on onEnd`, e); }
        }
        notify();
      }),
      onEnded(listener) { if (live()) endedListeners.subscribe(gestureId, listener); },
    };
  }

  const start: UiOngoing['begin'] = (actionId, givenDeps, params, given, admit) => boundary(() => {
    if (!given && !getAction) {
      console.warn('weasel dispatcher: beginUiOngoing called but no getAction was provided to createDispatcher');
      return null;
    }
    const asked = given ?? getAction?.(actionId);
    if (asked?.invoker?.timing !== 'ongoing') return null;
    const gestureId = uiGestureId(actionId, ++seq);
    const committed = claim(actionId, gestureId, givenDeps);
    // The prior handle's end began the action again, or ended every UI handle.
    if (!owns(actionId, gestureId)) return null;
    // Asked only now, so the action and its deps are what the prior handle's commit left.
    const admitted: UiOngoingStart | null = admit ? admit(committed) : { action: asked, deps: givenDeps };
    if (admitted?.action.invoker?.timing !== 'ongoing' || !owns(actionId, gestureId)) {
      release(actionId, gestureId);
      return null;
    }
    const { action, deps } = admitted;
    byAction.set(actionId, { gestureId, deps });
    const handle = startAdmitted(actionId, admitted, admitted.action.invoker, params);
    if (!handle || isEmptyOngoingHandle(handle)) {
      release(actionId, gestureId);
      return null;
    }
    if (!owns(actionId, gestureId)) {
      // `start` began the action again or ended every UI handle, and nothing would end what it returned.
      cancelQuietly(actionId, handle, deps);
      return null;
    }

    let open: boolean;
    try {
      open = inFlight.open(gestureId, handle, null, { action, params: () => admitted.startParams ?? params, left: () => {
        endedListeners.emit(gestureId);
        endedListeners.clear(gestureId);
      } });
    } catch (e) {
      console.error(`weasel dispatcher: action "${actionId}" threw on subscribe`, e);
      release(actionId, gestureId);
      cancelQuietly(actionId, handle, deps);
      return null;
    }
    // A listener its subscription told at once canceled it or began the action again, and ended it.
    if (!open) return null;
    notify();
    return inFlight.handles.get(gestureId) === handle ? control(actionId, gestureId, handle, deps) : null;
  });

  return {
    begin: (...args) => {
      const begun = start(...args);
      // Subscribers are told as the boundary closes, and one may have ended the handle.
      return begun?.active ? begun : null;
    },
    clear: () => { byAction.clear(); },
  };
}

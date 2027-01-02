import { pastDragThreshold, replayedInputSurface } from '@weasel-js/gestures';
import { openPointerSession } from '../pointerSession';
import { offerEscape } from '../pointerSession/escapeTakers';

/**
 * A drag that does not start until the pointer has moved far enough to mean
 * it. Below the threshold the gesture is still a click; above it, `onStart`
 * fires once and every later move is a drag.
 *
 * The pointer lifecycle underneath — capture, pointer identity, lost-capture
 * and missed-release recovery, teardown — belongs to `openPointerSession`.
 */
export interface ThresholdDragOptions {
  /** Travel, in CSS pixels, that makes the press a drag. Default `DRAG_THRESHOLD_PX`. A component
   *  passes `useKitSetting('gestures.dragPx')` here, which falls through to that default when unset. */
  threshold?: number;
  /** Element the session opens on. Defaults to `e.currentTarget`; a list must
   *  pass its container, since a grabbed row unmounting drops capture. */
  origin?: Element;
  /** When the origin captures the pointer: at the press (the default), or only once the press is a drag. Capture at
   *  the press retargets the release, so the click a press below the threshold means lands off what was pressed. */
  captureAt?: 'press' | 'threshold';
  /** The press became a drag. One that throws ends the gesture as a cancel, calling `onCancel`, and the error is
   *  rethrown. */
  onStart?: (e: PointerEvent) => void;
  onMove: (e: PointerEvent) => void;
  onEnd: (e: PointerEvent) => void;
  /** Released below the threshold — the click the press turned out to be. */
  onClick?: (e: PointerEvent) => void;
  /** Ended without a release: pointercancel, lost capture, a window blur, Escape during the drag, `cancel()`, or a
   *  release the document never saw below the threshold, unless `missedRelease` is `'click'`. */
  onCancel?: () => void;
  /** What a release the document never saw (a move reporting no held button) means before the press became a drag,
   *  however far that move lies: `'cancel'` (the default), since where it was let go is unknown, or `'click'`,
   *  reported at that move, for a caller whose click does not depend on where the press was let go. Once the press
   *  is a drag it always ends the drag. */
  missedRelease?: 'cancel' | 'click';
}

/** Handle returned by `startThresholdDrag` exposing live gesture state. */
export interface ThresholdDragHandle {
  /** True after the pointer has moved past `threshold` while the drag is live; false again once it ends or cancels. */
  isDragging: () => boolean;
  /** End the gesture now, as a cancel. For an unmount, or any other rule the caller owns. */
  cancel: () => void;
}

/** Begin a threshold-gated drag from a React PointerDown event; returns a handle exposing live state. */
export function startThresholdDrag(
  e: React.PointerEvent,
  opts: ThresholdDragOptions,
): ThresholdDragHandle {
  const start = { clientX: e.clientX, clientY: e.clientY };
  let activated = false;
  // Set by `cancel()`, which `onStart` may call while the release that started it is being handled.
  let canceled = false;
  let notifiedCancel = false;
  const notifyCancel = (): void => {
    if (notifiedCancel) return;
    notifiedCancel = true;
    opts.onCancel?.();
  };
  const origin = opts.origin ?? (e.currentTarget as Element);
  const late = opts.captureAt === 'threshold';

  const maybeActivate = (ev: PointerEvent, capture: boolean) => {
    if (activated || !pastDragThreshold(start, ev, opts.threshold)) return;
    activated = true;
    if (late && capture) session.capture();
    try {
      opts.onStart?.(ev);
    } catch (err) {
      // A drag that failed to start must not move or commit: it ends as a cancel, and the error still surfaces.
      canceled = true;
      try {
        if (session.active) session.cancel();
        else notifyCancel();
      } catch (cleanupError) {
        console.error(cleanupError);
      }
      throw err;
    }
  };

  const keys: EventTarget = origin.ownerDocument.defaultView ?? origin.ownerDocument;
  // Window capture, and stopped there: the Escape that ends a drag must not also close the dialog the drag is in.
  // Before the press is a drag, Escape passes on to whatever else wants it.
  const unlisten = offerEscape(keys, () => {
    if (!activated || !session.active) return false;
    session.cancel();
    return true;
  }, replayedInputSurface(e.nativeEvent));

  // Below the threshold a release nobody saw is no click: where it came is unknown.
  const session = openPointerSession(origin, e, {
    onMove: (ev) => {
      maybeActivate(ev, true);
      if (activated && session.active) opts.onMove(ev);
    },
    onEnd: (ev) => {
      unlisten();
      // A missed release ends at a move made after the button came up, so only a real release is a drag's end.
      if (ev.type === 'pointerup') maybeActivate(ev, false);
      if (canceled) notifyCancel();
      else if (activated) opts.onEnd(ev);
      else opts.onClick?.(ev);
    },
    onCancel: () => {
      unlisten();
      notifyCancel();
    },
  }, { capture: !late, escape: false, missedRelease: () => (activated || opts.missedRelease === 'click' ? 'end' : 'cancel') });

  return {
    isDragging: () => activated && !canceled && session.active,
    cancel: () => {
      canceled = true;
      session.cancel();
    },
  };
}

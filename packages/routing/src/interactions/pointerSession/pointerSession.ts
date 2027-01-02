/**
 * The DOM half of a drag: one pointer, held down, from press to release.
 *
 * Every pointerdown-to-pointerup lifecycle in the kit used to answer capture,
 * pointer identity, teardown and lost-pointer recovery for itself, and each
 * answered them differently. This is the one place those are decided; anything
 * above it — thresholds, coordinate spaces, what the drag *means* — belongs to
 * its caller.
 */
import { isMissedRelease, pressedElementOf, replayedInputSurface, reportsButtons } from '@weasel-js/gestures';
import { containsComposed } from '../elementAt';
import { offerEscape } from './escapeTakers';

/** The DOM event that says capture went away mid-gesture. */
const LOST_CAPTURE_EVENT = 'lostpointercapture';

/** Why a session ended without the pointer being released. */
export type PointerSessionCancelReason =
  /** The browser cancelled the pointer (touch interrupted, palm rejection). */
  | 'pointercancel'
  /** The origin left the document mid-gesture, taking capture with it. */
  | 'lostcapture'
  /** `cancel()` — an unmount, Escape, a consumer's own rule. */
  | 'aborted'
  /** The window lost focus, so the release may never come, or come somewhere unseen. */
  | 'blur'
  /** A move reported no button held, in a session opened with `missedRelease: 'cancel'`. */
  | 'missedrelease'
  /** A new press arrived on this pointer, so the tracked one had ended. */
  | 'superseded'
  /** Escape was pressed, in a session not opened with `escape: false`. */
  | 'escape';

/** What {@link openPointerSession} reports. Exactly one of `onEnd` / `onCancel` fires when the session ends. */
export interface PointerSessionCallbacks {
  /** Every move belonging to this pointer, while it is still held. */
  onMove?: (e: PointerEvent) => void;
  /** The pointer was released. Fires once, after teardown: the session is inactive, out of {@link heldWithin}, and
   *  has released capture. */
  onEnd?: (e: PointerEvent) => void;
  /** The session ended without a release. Fires once, after teardown, as `onEnd` does. */
  onCancel?: (reason: PointerSessionCancelReason) => void;
}

/** Options for {@link openPointerSession}. */
export interface PointerSessionOptions {
  /** Ask the origin element to capture the pointer. Default `true`. Capture
   *  keeps hover and click off everything the drag passes over; the session
   *  does not depend on it to keep receiving events. */
  capture?: boolean;
  /** Escape ends the session as canceled, reporting `'escape'`, and goes no further than the session. Default
   *  `true`. A predicate answers when Escape arrives. A false answer leaves the key available. */
  escape?: boolean | (() => boolean);
  /** A window blur ends the session as canceled, reporting `'blur'`. Default `true`. */
  blur?: boolean;
  /** What a move reporting no held button, the release the document never saw, ends the session as: `'end'`
   *  (the default), released at that move's point, or `'cancel'`, reporting `'missedrelease'`, for a caller to
   *  whom where it was let go matters. A function is asked at that move. */
  missedRelease?: 'end' | 'cancel' | (() => 'end' | 'cancel');
}

/** A live drag opened by {@link openPointerSession}. */
export interface PointerSession {
  /** The pointer this session follows, taken from the press. */
  readonly pointerId: number;
  /** False once the session has ended, by any route. */
  readonly active: boolean;
  /** End the session now, reporting `'aborted'`. Idempotent. */
  cancel: () => void;
  /** Capture the pointer to the origin now, for a session opened with `capture: false` that
   *  leaves its press's click alone until it turns into a drag. Released at teardown. */
  capture: () => void;
}

// Every session still open, so a surface can tell when something inside it has taken its pointer.
const OPEN = new Map<PointerSession, { origin: Element; replay: Element | undefined; captured: () => boolean; tookHold: () => boolean }>();

// Releases that ended a session whose origin had the pointer captured, which it lets go of before anyone is told.
const CAPTURED_RELEASES = new WeakMap<Event, Element>();

/** Whether a session had `el`, which `up` landed on, capture the pointer it releases, though the capture may already have been let go. */
export function releasedFromCapture(el: EventTarget, up: PointerEvent): boolean {
  const captor = CAPTURED_RELEASES.get(up);
  if (captor !== undefined) return captor === el;
  if (pressedElementOf(up) !== el) return false;
  for (const [session, { origin, tookHold }] of OPEN) {
    if (origin === el && session.pointerId === up.pointerId && tookHold()) return true;
  }
  return false;
}

/**
 * Whether a session other than `self` follows `pointerId` from `surface` or an
 * element inside it: an item in the surface running a drag of its own, or
 * another dispatcher on the surface that opened one for the press first. A
 * surface that yields to it is how an item's drag preempts the surface's, and
 * how one press runs one gesture however many dispatchers share an element.
 */
export function heldWithin(pointerId: number, surface: Element, self?: PointerSession): boolean {
  for (const [session, { origin }] of OPEN) {
    if (session !== self && session.pointerId === pointerId && containsComposed(surface, origin)) return true;
  }
  return false;
}

export function cancelPointerSessionsWithin(surface: Element): void {
  for (const [session, { origin, replay }] of [...OPEN]) {
    if (!replay && containsComposed(surface, origin)) session.cancel();
  }
}

function recoverMissedRelease(
  policy: PointerSessionOptions['missedRelease'], cancel: () => void, end: () => void,
): void {
  let how;
  try {
    how = typeof policy === 'function' ? policy() : policy;
  } catch (error) {
    cancel();
    throw error;
  }
  if (how === 'cancel') cancel();
  else end();
}

function offerSessionEscape(
  keys: EventTarget, escape: PointerSessionOptions['escape'], cancel: () => void, replay: Element | undefined,
): () => void {
  if (escape === false) return () => {};
  return offerEscape(keys, () => {
    if (typeof escape === 'function' && !escape()) return false;
    cancel();
    return true;
  }, replay);
}

/**
 * Open a session for the pointer that `down` belongs to.
 *
 * Listens on the origin's document rather than on the element: a captured
 * element that is removed mid-drag stops receiving events, and every listener
 * hung on it goes with it. Recovery rules close the gaps a plain
 * pointerup/pointercancel pair leaves — losing capture cancels only once the
 * origin has left the document, a move reporting no held button is read as
 * the release that never arrived, a fresh press on the same pointer says
 * the tracked one had already ended, and a window blur cancels.
 */
export function openPointerSession(
  origin: Element,
  down: PointerEvent | React.PointerEvent,
  cb: PointerSessionCallbacks,
  opts: PointerSessionOptions = {},
): PointerSession {
  const pointerId = down.pointerId;
  // A session opened ahead of the document's capture phase (from a window listener) hears its own press there.
  const opening: Event = 'nativeEvent' in down ? down.nativeEvent : down;
  const replay = replayedInputSurface(opening);
  const doc = origin.ownerDocument ?? document;
  const win = opts.blur === false || replay ? null : doc.defaultView;
  // Window capture, and stopped there: the Escape that ends a drag must not also close the dialog the drag is in.
  const keys: EventTarget = doc.defaultView ?? doc;
  const buttonsReported = reportsButtons(down);
  let active = true;
  let captured = opts.capture !== false;
  // Whether the browser granted the capture asked for.
  let tookHold = false;
  let captureLost = false;
  let withdrawEscape = () => {};

  const teardown = () => {
    active = false;
    OPEN.delete(session);
    doc.removeEventListener('pointermove', onMove, true);
    doc.removeEventListener('pointerup', onUp, true);
    doc.removeEventListener('pointercancel', onPointerCancel, true);
    doc.removeEventListener('pointerdown', onRepress, true);
    withdrawEscape();
    win?.removeEventListener('blur', onBlur);
    origin.removeEventListener(LOST_CAPTURE_EVENT, onLostCapture);
    doc.removeEventListener(LOST_CAPTURE_EVENT, onLostCapture, true);
    // A session opened on the same origin for a new press of this pointer has taken the capture over.
    if (captured && !capturedByAnother()) {
      try { origin.releasePointerCapture?.(pointerId); } catch { /* already gone */ }
    }
  };

  const mine = (e: PointerEvent) => e.pointerId === pointerId;
  const capturedByAnother = () => [...OPEN].some(([other, held]) =>
    other.pointerId === pointerId && held.origin === origin && held.captured());

  const end = (e: PointerEvent) => {
    if (!active) return;
    if (tookHold && pressedElementOf(e) === origin) CAPTURED_RELEASES.set(e, origin);
    teardown();
    cb.onEnd?.(e);
  };

  const abort = (reason: PointerSessionCancelReason) => {
    if (!active) return;
    teardown();
    cb.onCancel?.(reason);
  };

  function onMove(e: PointerEvent) {
    if (!active || !mine(e)) return;
    if (captureLost) {
      tookHold = origin.hasPointerCapture?.(pointerId) === true;
      captureLost = false;
    }
    if (buttonsReported && isMissedRelease(e, down)) {
      recoverMissedRelease(opts.missedRelease, () => { abort('missedrelease'); }, () => { end(e); });
      return;
    }
    cb.onMove?.(e);
  }
  function onUp(e: PointerEvent) {
    if (mine(e)) end(e);
  }
  function onPointerCancel(e: PointerEvent) {
    if (mine(e)) abort('pointercancel');
  }
  // A press on a pointer we still believe is held: the release landed
  // somewhere that never told us, and where it ended is unknown — so this
  // cancels rather than ending at the new press's coordinates.
  function onRepress(e: PointerEvent) {
    if (mine(e) && e !== opening) abort('superseded');
  }
  function onBlur() {
    abort('blur');
  }
  // Losing capture only ends the gesture when the origin is gone, because
  // then nothing more is coming. While it is still in the document the
  // session keeps tracking: it listens there, not on the origin, so it needs
  // capture for retargeting and not for delivery. Chrome releases capture
  // implicitly a beat *before* it delivers `pointerup`, so cancelling here
  // unconditionally threw away releases that had already been dispatched.
  function onLostCapture(e: Event) {
    if (!captured || !mine(e as PointerEvent)) return;
    // An origin adopted into another document is gone from the one the session listens in.
    if (!origin.isConnected || origin.ownerDocument !== doc) abort('lostcapture');
    else if (pressedElementOf(e) === origin) captureLost = true;
  }

  // Best-effort: a detached element throws, and jsdom's implementation
  // records the call and does nothing. Neither is a reason to fail the drag.
  const capture = () => {
    captured = true;
    captureLost = false;
    try {
      origin.setPointerCapture?.(pointerId);
      tookHold = origin.hasPointerCapture?.(pointerId) === true;
    } catch { /* uncaptured is fine */ }
  };
  if (captured) capture();
  // Capture phase, so a consumer's own stopPropagation cannot strand a session.
  doc.addEventListener('pointermove', onMove, true);
  doc.addEventListener('pointerup', onUp, true);
  doc.addEventListener('pointercancel', onPointerCancel, true);
  doc.addEventListener('pointerdown', onRepress, true);
  withdrawEscape = offerSessionEscape(keys, opts.escape, () => abort('escape'), replay);
  win?.addEventListener('blur', onBlur);
  // Chrome sends it to the document, not the origin, once the origin has left it.
  origin.addEventListener(LOST_CAPTURE_EVENT, onLostCapture);
  doc.addEventListener(LOST_CAPTURE_EVENT, onLostCapture, true);

  const session: PointerSession = {
    pointerId,
    get active() { return active; },
    cancel: () => abort('aborted'),
    capture: () => { if (active && !captured) capture(); },
  };
  OPEN.set(session, { origin, replay, captured: () => captured, tookHold: () => tookHold });
  return session;
}

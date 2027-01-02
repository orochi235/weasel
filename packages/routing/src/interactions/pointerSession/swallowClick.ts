import { openPointerSession } from './pointerSession';

/** Options for {@link swallowClick} and {@link swallowNextClick}. */
export interface SwallowClickOptions {
  /** Keep the click's default action (a link's navigation, a label's toggle), and only stop it reaching
   *  listeners: for the click a press already reported. Default `false`, which cancels it too. */
  keepDefault?: boolean;
  /** Swallow only the click this pointer raises. A click another pointer raises, such as a second finger's tap, is
   *  let through and the swallow stays armed; a click that names no pointer is still swallowed. Default: any click. */
  pointerId?: number;
}

/** The pointer a click names, or `null` where it names none: a plain `MouseEvent`, or a keyboard's click (`-1`). */
function clickPointer(e: Event): number | null {
  const id = (e as Partial<PointerEvent>).pointerId;
  return typeof id === 'number' && id >= 0 ? id : null;
}

/**
 * Swallow the next click on `target`, or inside it, until the returned function is called: the click a drag's
 * release raises, which would otherwise land on whatever the press began on. Listens in the capture phase until
 * it has swallowed one.
 */
export function swallowClick(target: EventTarget, opts: SwallowClickOptions = {}): () => void {
  return guardClick(target, opts);
}

function guardClick(
  target: EventTarget, opts: SwallowClickOptions, matches?: (pointer: number | null) => boolean,
): () => void {
  const disarm = (): void => target.removeEventListener('click', swallow, { capture: true });
  function swallow(e: Event): void {
    const from = clickPointer(e);
    if (opts.pointerId !== undefined && from !== null && from !== opts.pointerId) return;
    disarm();
    if (matches?.(from) === false) return;
    e.stopImmediatePropagation();
    if (!opts.keepDefault) e.preventDefault();
  }
  target.addEventListener('click', swallow, { capture: true });
  return disarm;
}

/** How long a release's click is waited for when no press or key comes first. A touch tap's click is its own
 *  input event after the `pointerup`, and on a page with no mobile viewport it waits out the double-tap delay. */
const RELEASE_CLICK_MS = 500;

/**
 * Swallow the click the release being handled now raises, if it raises one: on `target`, until a click comes, the
 * next press or key anywhere in its window, or {@link RELEASE_CLICK_MS}. A real click always follows a press or a key,
 * so a release that raises none never eats one. Given the released pointer's `pointerId`, another finger's click in
 * that time passes.
 */
export function swallowNextClick(target: EventTarget, opts: SwallowClickOptions = {}): void {
  const view = viewOf(target);
  const released = new Set<number>();
  const onUp = (e: Event): void => {
    const id = clickPointer(e);
    if (id !== null && (opts.pointerId === undefined || opts.pointerId === id)) released.add(id);
  };
  const disarm = guardClick(target, opts, (id) => {
    lift();
    return id === null || !released.has(id);
  });
  const lift = (): void => {
    disarm();
    clearTimeout(timer);
    view.removeEventListener('pointerdown', lift, { capture: true });
    view.removeEventListener('keydown', lift, { capture: true });
    view.removeEventListener('pointerup', onUp, { capture: true });
  };
  const timer = setTimeout(lift, RELEASE_CLICK_MS);
  view.addEventListener('pointerdown', lift, { capture: true });
  view.addEventListener('keydown', lift, { capture: true });
  // The guard records releases per pointer, including those whose press it never heard.
  // eslint-disable-next-line no-restricted-syntax
  view.addEventListener('pointerup', onUp, { capture: true });
}

/** Options for {@link swallowRelease}. */
export interface SwallowReleaseOptions {
  /** Called once the wait is over: the release came, or the wait was canceled. */
  onDone?: () => void;
}

/**
 * Wait for the release of the press `down` on `origin`, a press whose gesture was canceled with the pointer still
 * down (by Escape, a lost window focus, or its owner), and swallow the click that release raises, for that pointer
 * only. The wait is uncaptured, and neither Escape nor a blur ends it, since the pointer is still down after either.
 * A new primary press of the same pointer type does: that type has no other pointer down, so the release went unseen.
 * Returns a cancel, which stops waiting and swallows nothing: an owner keeps it with its gestures and calls it when it
 * unmounts. An owner canceling a gesture because it is unmounting opens none.
 */
export function swallowRelease(
  origin: Element,
  down: PointerEvent | React.PointerEvent,
  opts: SwallowReleaseOptions = {},
): () => void {
  const view = viewOf(origin);
  const pointerId = down.pointerId;
  const doc = origin.ownerDocument;
  // A touch pressed again comes under a new id, which the session does not follow.
  const onPress = (e: PointerEvent): void => {
    if (e.isPrimary && e.pointerType === down.pointerType && e.pointerId !== pointerId) session.cancel();
  };
  const done = (): void => {
    doc.removeEventListener('pointerdown', onPress, true);
    opts.onDone?.();
  };
  const session = openPointerSession(origin, down, {
    onEnd: () => {
      swallowNextClick(view, { pointerId });
      done();
    },
    onCancel: done,
  }, { capture: false, escape: false, blur: false });
  doc.addEventListener('pointerdown', onPress, true);
  return () => session.cancel();
}

/** The window whose input `target` hears: a node's or a document's, or `target` itself (a window). */
export function viewOf(target: EventTarget): EventTarget {
  const n = target as Partial<Node>;
  if (n.nodeType === undefined) return target;
  const doc = n.nodeType === Node.DOCUMENT_NODE ? (target as Document) : n.ownerDocument;
  return doc?.defaultView ?? target;
}

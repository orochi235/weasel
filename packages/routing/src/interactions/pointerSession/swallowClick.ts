import { openPointerSession } from './pointerSession';

/** Options for {@link swallowClick} and {@link swallowNextClick}. */
export interface SwallowClickOptions {
  /** Keep the click's default action (a link's navigation, a label's toggle), and only stop it reaching
   *  listeners: for the click a press already reported. Default `false`, which cancels it too. */
  keepDefault?: boolean;
  /** The pointer whose click to swallow: a click another pointer raises passes and leaves the guard armed. A click
   *  with no usable pointer id (a plain `MouseEvent`, or `-1`) is swallowed whatever this is. Default: any click. */
  pointerId?: number;
}

/** Whether `e` names a pointer other than `pointerId`. One that names none is not another's. */
function anotherPointer(e: Event, pointerId: number | undefined): boolean {
  if (pointerId === undefined) return false;
  const from = (e as Partial<PointerEvent>).pointerId;
  return typeof from === 'number' && from !== -1 && from !== pointerId;
}

/**
 * Swallow the next click on `target`, or inside it, until the returned function is called: the click a drag's
 * release raises, which would otherwise land on whatever the press began on. Listens in the capture phase until
 * it has swallowed one.
 */
export function swallowClick(target: EventTarget, opts: SwallowClickOptions = {}): () => void {
  const disarm = () => target.removeEventListener('click', swallow, { capture: true });
  function swallow(e: Event): void {
    if (anotherPointer(e, opts.pointerId)) return;
    disarm();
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
export function swallowNextClick(target: EventTarget, opts?: SwallowClickOptions): void {
  const view = viewOf(target);
  const disarm = swallowClick(target, opts);
  const lift = (): void => {
    disarm();
    clearTimeout(timer);
    view.removeEventListener('pointerdown', lift, { capture: true });
    view.removeEventListener('keydown', lift, { capture: true });
  };
  const timer = setTimeout(lift, RELEASE_CLICK_MS);
  view.addEventListener('pointerdown', lift, { capture: true });
  view.addEventListener('keydown', lift, { capture: true });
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
  const session = openPointerSession(origin, down, {
    onEnd: () => {
      swallowNextClick(view, { pointerId });
      opts.onDone?.();
    },
    onCancel: () => opts.onDone?.(),
  }, { capture: false, escape: false, blur: false });
  return () => session.cancel();
}

/** The window whose input `target` hears: a node's or a document's, or `target` itself (a window). */
export function viewOf(target: EventTarget): EventTarget {
  const n = target as Partial<Node>;
  if (n.nodeType === undefined) return target;
  const doc = n.nodeType === Node.DOCUMENT_NODE ? (target as Document) : n.ownerDocument;
  return doc?.defaultView ?? target;
}

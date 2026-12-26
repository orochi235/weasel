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
 * release raises, which would otherwise land on whatever the press began on. Listens in the capture phase, once.
 */
export function swallowClick(target: EventTarget, opts: SwallowClickOptions = {}): () => void {
  const disarm = (): void => target.removeEventListener('click', swallow, { capture: true });
  function swallow(e: Event): void {
    const from = clickPointer(e);
    if (opts.pointerId !== undefined && from !== null && from !== opts.pointerId) return;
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
 * so a release that raises none never eats one.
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

/** The window whose input `target` hears: a node's or a document's, or `target` itself (a window). */
export function viewOf(target: EventTarget): EventTarget {
  const n = target as Partial<Node>;
  if (n.nodeType === undefined) return target;
  const doc = n.nodeType === Node.DOCUMENT_NODE ? (target as Document) : n.ownerDocument;
  return doc?.defaultView ?? target;
}

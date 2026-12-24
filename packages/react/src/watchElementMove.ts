import { isContainingBlock } from './containingBlock';
import { recheckSlowly } from './slowRecheck';
import { watchResize } from './watchResize';

/** Far enough past the viewport that nothing on the page is clipped by the root it widens. */
const FAR = 1e5;

// Half a pixel of slack: two measurements that disagreed by rounding would report every
// frame, and the floored frame cannot see a move that small anyway.
function movedTo(box: DOMRectReadOnly, now: DOMRectReadOnly): boolean {
  return Math.abs(now.left - box.left) > 0.5 || Math.abs(now.top - box.top) > 0.5
    || Math.abs(now.width - box.width) > 0.5 || Math.abs(now.height - box.height) > 0.5;
}

/** The element `el` is laid out inside: the slot it is assigned to, else its parent, else its shadow root's host. */
const laidOutIn = (el: Element): Element | null =>
  el.assignedSlot ?? el.parentElement ?? (el.parentNode as Partial<ShadowRoot> | null)?.host ?? null;

const clips = (overflow: string): boolean => overflow !== '' && overflow !== 'visible';

/**
 * The nearest ancestor that clips `element`'s overflow on its containing-block chain, short of the document and
 * across shadow roots: the root its moves are framed in. Null for a fixed box with no transformed (or otherwise containing) ancestor, whose
 * containing block is the viewport.
 */
function clipRootOf(element: Element): Element | null {
  const view = element.ownerDocument.defaultView;
  if (!view) return null;
  const top = element.ownerDocument.documentElement;
  let position = view.getComputedStyle(element).position;
  for (let a = laidOutIn(element); a && a !== top; a = laidOutIn(a)) {
    const style = view.getComputedStyle(a);
    if (!isContainingBlock(a, position, style)) continue;
    if (clips(style.overflowX) || clips(style.overflowY)) return a;
    position = style.position;
  }
  return null;
}

function rootFrame(root: Element | null, doc: HTMLElement) {
  const r = root?.getBoundingClientRect();
  const layout = root as (Element & { offsetWidth?: number; offsetHeight?: number }) | null;
  const scaleX = r?.width && layout?.offsetWidth ? r.width / layout.offsetWidth : 1;
  const scaleY = r?.height && layout?.offsetHeight ? r.height / layout.offsetHeight : 1;
  const left = r && root ? r.left + root.clientLeft * scaleX : 0;
  const top = r && root ? r.top + root.clientTop * scaleY : 0;
  const right = root ? left + root.clientWidth * scaleX : doc.clientWidth;
  const bottom = root ? top + root.clientHeight * scaleY : doc.clientHeight;
  // A layout size is rounded to whole pixels, so the drawn one can pass it by up to one unscaled.
  const enlarged = Boolean(r && layout
    && (r.width > (layout.offsetWidth ?? r.width) + 1 || r.height > (layout.offsetHeight ?? r.height) + 1));
  return { left, top, right, bottom, scaleX, scaleY, enlarged };
}

/** The least size, in the root's local pixels, a frame a pixel inside the box can be inset along. */
const MIN_INSET = 4;

/**
 * Whether the outer and inner frames of a box shown whole follow every change of a viewport pixel, on both axes. A
 * thin axis has no inset, and margins are whole local pixels, each more than a viewport pixel in an enlarged root.
 */
const framesFollow = (box: DOMRectReadOnly, root: ReturnType<typeof rootFrame>): boolean =>
  !root.enlarged && box.width / root.scaleX >= MIN_INSET && box.height / root.scaleY >= MIN_INSET;

/** The observer applies root margins in the root's local pixels, before transforming its frame. */
function marginAround(box: DOMRectReadOnly, root: ReturnType<typeof rootFrame>, inside = false): string {
  const { left, top, right, bottom, scaleX, scaleY } = root;
  return [(box.top - top) / scaleY, (right - box.right) / scaleX,
    (bottom - box.bottom) / scaleY, (box.left - left) / scaleX]
    .map((inset, side) => {
      const dimension = side % 2 === 0 ? box.height / scaleY : box.width / scaleX;
      return `${inside && dimension >= MIN_INSET ? -(Math.ceil(inset) + 1) : -Math.floor(inset)}px`;
    })
    .join(' ');
}

/**
 * Calls `onChange` once how much of `element` a root (`root` widened by `rootMargin`) holds moves off `ratio`, by
 * thresholds either side of it, or its first report finds the box moved off `box`. Rounding can put that first report
 * a hair off `ratio`, so the thresholds are centered on its own reading. Returns the function that stops watching.
 */
function watchRatio(
  element: Element, box: DOMRectReadOnly, root: Element | Document, rootMargin: string, ratio: number,
  onChange: () => void,
): () => void {
  const slack = 0.5 / Math.max(box.width, box.height);
  let io: IntersectionObserver | null = null;
  const stop = (): void => {
    io?.disconnect();
    io = null;
  };
  const watch = (at: number): void => {
    stop();
    let first = true;
    const own: IntersectionObserver = new IntersectionObserver((entries) => {
      // An observer still delivers entries queued before it disconnected.
      if (io !== own) return;
      const entry = entries[0];
      if (!first || entries.length > 1 || movedTo(box, entry.boundingClientRect)) {
        stop();
        onChange();
        return;
      }
      first = false;
      if (Math.abs(entry.intersectionRatio - at) > slack) watch(entry.intersectionRatio);
    }, { root, rootMargin, threshold: [Math.max(0, at - slack), Math.min(1, at + slack)] });
    io = own;
    own.observe(element);
  };
  watch(ratio);
  return stop;
}

/**
 * Calls `onArea` once `element`'s box has an area, which a box with none needs before it can be framed. A transform
 * (an opening `scale(0)`) gives it one without resizing its layout box, so a transition or animation ending, and a
 * look every second, check as well as a resize. Returns the function that stops waiting.
 */
function awaitArea(element: Element, onArea: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = (): void => {
    clearTimeout(timer);
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) timer = setTimeout(check, 1000);
    else onArea();
  };
  // From the next task: a watch can start in a commit inside another ResizeObserver's delivery, where observing an
  // element no deeper than the one delivered skips it and Chrome reports a loop. Its first report checks the box.
  let unwatchResize: (() => void) | undefined;
  const startResize = setTimeout(() => {
    unwatchResize = watchResize(element, check);
  }, 0);
  element.addEventListener('transitionend', check);
  element.addEventListener('animationend', check);
  timer = setTimeout(check, 1000);
  return () => {
    clearTimeout(timer);
    clearTimeout(startResize);
    unwatchResize?.();
    element.removeEventListener('transitionend', check);
    element.removeEventListener('animationend', check);
  };
}

/**
 * Call `onMove` when `element`'s box moves in the viewport for a reason no
 * event reports: a sibling collapsing, content loading above it. A scroll or a
 * resize of the element may also call it; a caller already listening for those
 * hears a second, harmless report. Returns the function that stops watching.
 *
 * There is no observer for position, so this frames the element's current box
 * with an `IntersectionObserver` whose root margin is that box exactly. Any move
 * changes how much of the element the frame holds, which the observer reports,
 * and the frame is then rebuilt around the new box. A resize that keeps the box
 * inside its frame changes nothing the frame holds, so a second frame a pixel
 * inside the box is watched as well.
 *
 * A frame only watches from its first report on, so that report is checked
 * against the box the frame was built around: a move in between is reported too.
 *
 * An element an ancestor clips is framed inside that ancestor, which is the
 * observer's root, so no clip stands between the element and its frame; and the
 * ancestor is watched the same way, for a move that carries both. Some boxes can
 * change without changing either ratio: a clipped one, one under 4 pixels wide or
 * tall, and one whose clipping ancestor is scaled up. Those are also checked
 * about once a second while their document is visible. The clipping
 * ancestor is the one found when the watch starts.
 */
export function watchElementMove(element: Element, onMove: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const doc = element.ownerDocument.documentElement;
  const clipRoot = clipRootOf(element);
  let observer: IntersectionObserver | null = null;
  let unwatchShown: (() => void) | undefined;
  let unwatchSize: (() => void) | undefined;
  let unwatchInner: (() => void) | undefined;
  let unwatchSlow: (() => void) | undefined;
  // An observer still delivers entries queued before it disconnected, so each answers only while it is the one
  // installed; and `onMove` may stop the watch itself.
  let stopped = false;
  const report = (): boolean => {
    if (stopped) return false;
    onMove();
    return !stopped;
  };

  const disconnect = (): void => {
    unwatchSlow?.();
    unwatchSlow = undefined;
    observer?.disconnect();
    observer = null;
    unwatchInner?.();
    unwatchInner = undefined;
    unwatchShown?.();
    unwatchShown = undefined;
    unwatchSize?.();
    unwatchSize = undefined;
  };

  const awaitSize = (): void => {
    unwatchSize = awaitArea(element, () => { if (report()) frame(1); });
  };

  const reframe = (): void => { if (report()) frame(1); };

  /**
   * A box an ancestor clips can move without its overlap with the frame changing: the part it hid comes into view
   * as fast as the part leaving the frame goes. How much of it shows does change, so that is watched too, against
   * a root too large to clip it.
   */
  const watchShown = (box: DOMRectReadOnly, ratio: number): void => {
    unwatchShown?.();
    if (stopped) return;
    unwatchShown = watchRatio(element, box, element.ownerDocument, `${FAR}px`, ratio, reframe);
  };

  /**
   * A box resized inside a frame that holds it whole changes nothing the frame holds, but it changes how much of it
   * a frame a pixel inside the box holds, so that is watched too.
   */
  const watchInner = (box: DOMRectReadOnly, root: ReturnType<typeof rootFrame>): void => {
    unwatchInner?.();
    unwatchInner = undefined;
    const width = box.width / root.scaleX;
    const height = box.height / root.scaleY;
    if (stopped || (width < MIN_INSET && height < MIN_INSET)) return;
    const share = (size: number) => size >= MIN_INSET ? (size - 2) / size : 1;
    const inner = share(width) * share(height);
    unwatchInner = watchRatio(element, box, clipRoot ?? element.ownerDocument, marginAround(box, root, true), inner, reframe);
  };

  // Around `at`, a box a report already checked, so a move made since it was measured shows in the next first report.
  const frame = (threshold: number, at?: DOMRectReadOnly): void => {
    disconnect();
    if (stopped) return;
    const box = at ?? element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      awaitSize();
      return;
    }
    const root = rootFrame(clipRoot, doc);
    let first = true;
    const io: IntersectionObserver = new IntersectionObserver(
      (entries) => {
        if (stopped || observer !== io) return;
        const ratio = entries[0].intersectionRatio;
        const moved = first
          ? entries.length > 1 || movedTo(box, entries[0].boundingClientRect)
          : ratio !== threshold;
        if (moved) {
          if (report()) frame(1);
          return;
        }
        first = false;
        if (ratio === 1) watchInner(box, root);
        if (ratio !== 0 && ratio !== threshold) {
          frame(ratio, box);
          watchShown(box, ratio);
        }
        if (!unwatchSlow && (ratio < 1 || !framesFollow(box, root))) {
          unwatchSlow = recheckSlowly(element.ownerDocument, () => {
            const moved = movedTo(box, element.getBoundingClientRect());
            if (moved) reframe();
            else if (ratio === 0) frame(1e-7, box);
          });
        }
      },
      {
        // The element's own document, never the implicit root: inside an iframe that is the top-level viewport.
        root: clipRoot ?? element.ownerDocument,
        rootMargin: marginAround(box, root),
        threshold: Math.max(0, Math.min(1, threshold)) || 1,
      },
    );
    observer = io;
    io.observe(element);
  };

  const unwatchClip = clipRoot ? watchElementMove(clipRoot, () => void report()) : undefined;
  frame(1);
  return () => {
    stopped = true;
    unwatchClip?.();
    disconnect();
  };
}

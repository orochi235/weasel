import { createHolds, createPart } from '@weasel-js/registry';
import { activeNear } from '../../focusNear';
import { TOOLTIP_DELAY_MS } from '../Tooltip/Tooltip';

/** A held control's tooltip, opened and closed as the control is focused and pointed at. */
export interface HoldTooltip {
  /** The control followed. */
  readonly el: Element;
  /** Reads focus again, for a change no event reports. */
  sync(): void;
  /** What the bubble itself asks for: held open while it is pointed at, closed by a scroll. */
  bubble(open: boolean): void;
  /** Closes the tooltip and stops following. */
  stop(): void;
}

/** Whether the last pointer over anything in a watched document was a touch; undefined before one. */
const lastPointer = createPart((_doc: Document) => ({ touch: undefined as boolean | undefined }));

const watched = createHolds<Document>((doc) => {
  const last = lastPointer(doc);
  const onOver = (e: Event) => { last.touch = isTouch(e); };
  doc.addEventListener('pointerover', onOver, true);
  return () => {
    doc.removeEventListener('pointerover', onOver, true);
    last.touch = undefined;
  };
});

/** Tells a touch from a pointer that hovers in `doc` until released. A touch leaves `:hover` on what it tapped, which
 *  nothing later can tell from hover. */
export function watchTouch(doc: Document): () => void {
  return watched.hold(doc);
}

function isTouch(e: Event): boolean {
  return (e as PointerEvent).pointerType === 'touch';
}

/** Whether a pointer that hovers is over `el`; false where the document cannot say. */
function isHovered(el: Element): boolean {
  const doc = el.ownerDocument;
  const byTouch = lastPointer(doc).touch ?? doc.defaultView?.matchMedia?.('(hover: none)').matches ?? false;
  if (byTouch) return false;
  try {
    return el.matches(':hover');
  } catch {
    return false;
  }
}

/** A window without focus still names an active element, which a tooltip should not stay open for. */
function isFocusedWithin(el: Element): boolean {
  return el.ownerDocument.hasFocus() && el.contains(activeNear(el));
}

/**
 * Opens `el`'s tooltip while it is pointed at (after the tooltip delay), focused, or has its bubble pointed at, each
 * holding it open whatever the others do, from the moment it is called: a control already focused or pointed at shows it
 * at once. Focus is read each time, never remembered, since a focused node that is removed sends no event. Escape closes
 * it until focus or the pointer comes back; pressed outside `el`, it still reaches where it was pressed.
 */
export function openHoldTooltip(el: Element, setOpen: (open: boolean) => void): HoldTooltip {
  const doc = el.ownerDocument;
  const unwatch = watchTouch(doc);
  let pointer: 'away' | 'waiting' | 'over' = isHovered(el) ? 'over' : 'away';
  let overBubble = false;
  let dismissed = false;
  let open = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const removals = new MutationObserver(() => settle());
  const onEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (isFocusedWithin(el)) e.stopPropagation();
    dismiss();
  };
  const show = (next: boolean) => {
    if (next === open) return;
    open = next;
    if (open) {
      removals.observe(el, { childList: true, subtree: true });
      doc.addEventListener('keydown', onEscape, true);
    } else {
      removals.disconnect();
      doc.removeEventListener('keydown', onEscape, true);
    }
    setOpen(open);
  };
  const settle = (focused = isFocusedWithin(el)) => {
    const held = focused || pointer === 'over' || overBubble;
    if (!held) dismissed = false;
    show(held && !dismissed);
  };
  const dismiss = () => {
    clearTimeout(timer);
    if (pointer === 'waiting') pointer = 'over';
    overBubble = false;
    dismissed = true;
    settle();
  };

  const crosses = (e: Event) => !el.contains((e as PointerEvent | FocusEvent).relatedTarget as Node | null);
  const onOver = (e: Event) => {
    if (isTouch(e)) return;
    if (pointer === 'away') {
      pointer = 'waiting';
      timer = setTimeout(() => {
        pointer = 'over';
        dismissed = false;
        settle();
      }, TOOLTIP_DELAY_MS);
    }
    settle();
  };
  const onOut = (e: Event) => {
    if (isTouch(e)) return;
    if (crosses(e)) {
      clearTimeout(timer);
      pointer = 'away';
    }
    settle();
  };
  const onFocusIn = (e: Event) => {
    if (crosses(e)) dismissed = false;
    settle();
  };
  // The document names the element losing focus as active until the event is over.
  const onFocusOut = (e: Event) => settle(!crosses(e));

  el.addEventListener('pointerover', onOver);
  el.addEventListener('pointerout', onOut);
  el.addEventListener('focusin', onFocusIn);
  el.addEventListener('focusout', onFocusOut);
  settle();
  return {
    el,
    sync: () => settle(),
    bubble(next) {
      if (!next && !overBubble) {
        dismiss();
        return;
      }
      overBubble = next;
      settle();
    },
    stop() {
      clearTimeout(timer);
      unwatch();
      el.removeEventListener('pointerover', onOver);
      el.removeEventListener('pointerout', onOut);
      el.removeEventListener('focusin', onFocusIn);
      el.removeEventListener('focusout', onFocusOut);
      show(false);
    },
  };
}

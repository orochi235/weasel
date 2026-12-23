import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { Tooltip } from '../Tooltip';
import { TOOLTIP_DELAY_MS } from '../Tooltip/Tooltip';
import { useReasonTeller } from './Disabled';

/** What {@link useHoldReason} gives a control held for a reason. */
export interface HoldReasonParts {
  /** The id to add to the control's `aria-describedby`: what around it tells the reason already, else its own
   *  description. Undefined with no reason. */
  describedBy: string | undefined;
  /** Whether the control shows the reason itself, in a tooltip of its own. */
  tells: boolean;
  /** Follows the control with the reason's description and tooltip, which pointing at the control or focusing it
   *  opens. With no reason, or one told around the control, it adds nothing, and either way the control keeps its place, so it is not remounted. */
  wrap(node: ReactNode): ReactElement;
}

/**
 * The tooltip and description a disabled or read-only control shows for its reason, for a control whose focus
 * target the kit does not draw itself, such as a React Aria field. The control is the element just before the
 * description.
 */
export function useHoldReason(held: string | undefined): HoldReasonParts {
  const teller = useReasonTeller(held);
  const reason = teller === undefined ? held : undefined;
  const id = `${useId()}-reason`;
  const note = useRef<HTMLSpanElement>(null);
  const target = useRef<Element | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef(setOpen);
  const bound = useRef<{ el: Element | null; reason: string | undefined; stop: () => void } | null>(null);

  // The control can be replaced while the reason stays, so which element it is gets checked on every commit.
  useEffect(() => {
    const el = (reason && note.current?.previousElementSibling) || null;
    if (bound.current?.el === el && bound.current.reason === reason) return;
    bound.current?.stop();
    target.current = el;
    bound.current = { el, reason, stop: el ? follow(el, opener.current) : () => {} };
  });
  useEffect(() => () => {
    bound.current?.stop();
    bound.current = null;
  }, []);

  return {
    describedBy: teller ?? (reason ? id : undefined),
    tells: !!reason,
    wrap: (node) => (
      <>
        {node}
        {reason && <span ref={note} id={id} hidden>{reason}</span>}
        {reason && <Tooltip triggerRef={target as RefObject<Element>} open={open} onOpenChange={setOpen}>{reason}</Tooltip>}
      </>
    ),
  };
}

/** Joins `aria-describedby` id lists, leaving out the missing ones and any id named twice. */
export function describedBy(...ids: (string | undefined)[]): string | undefined {
  const joined = [...new Set(ids.flatMap((list) => list?.split(/\s+/) ?? []).filter(Boolean))].join(' ');
  return joined || undefined;
}

/**
 * Opens the tooltip while `el` is pointed at (after the tooltip delay) or focused, each holding it open whatever the
 * other does, from the moment it is called: a control already focused or pointed at shows it at once. Returns the
 * release.
 */
function follow(el: Element, setOpen: (open: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pointed = false;
  let shownByPointer = matchesHover(el);
  let focused = el.contains(el.ownerDocument.activeElement);
  const update = () => setOpen(focused || shownByPointer);
  const outside = (e: Event) => !el.contains((e as PointerEvent | FocusEvent).relatedTarget as Node | null);
  const over = () => {
    if (pointed || shownByPointer) return;
    pointed = true;
    timer = setTimeout(() => {
      shownByPointer = true;
      update();
    }, TOOLTIP_DELAY_MS);
  };
  const out = (e: Event) => {
    if (!outside(e)) return;
    clearTimeout(timer);
    pointed = false;
    shownByPointer = false;
    update();
  };
  const focusIn = () => {
    focused = true;
    update();
  };
  const focusOut = (e: Event) => {
    if (!outside(e)) return;
    focused = false;
    update();
  };
  if (focused || shownByPointer) update();
  el.addEventListener('pointerover', over);
  el.addEventListener('pointerout', out);
  el.addEventListener('focusin', focusIn);
  el.addEventListener('focusout', focusOut);
  return () => {
    clearTimeout(timer);
    el.removeEventListener('pointerover', over);
    el.removeEventListener('pointerout', out);
    el.removeEventListener('focusin', focusIn);
    el.removeEventListener('focusout', focusOut);
    setOpen(false);
  };
}

/** Whether the pointer is over `el`; false where the document cannot say. */
function matchesHover(el: Element): boolean {
  try {
    return el.matches(':hover');
  } catch {
    return false;
  }
}

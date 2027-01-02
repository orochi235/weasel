import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { Tooltip } from '../Tooltip';
import { useReasonTeller } from './Disabled';
import { openHoldTooltip, watchTouch, type HoldTooltip } from './holdTooltip';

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
 * target the kit does not draw itself, such as a React Aria field. What is wrapped must draw the control as its last visible
 * element, since the tooltip follows the element just before the description: a popover, whose anchor is an element
 * too, goes outside the wrap.
 */
export function useHoldReason(held: string | undefined): HoldReasonParts {
  const teller = useReasonTeller(held);
  const reason = teller === undefined ? held : undefined;
  const id = `${useId()}-reason`;
  const note = useRef<HTMLSpanElement>(null);
  const target = useRef<Element | null>(null);
  const [open, setOpen] = useState(false);
  const opener = useRef(setOpen);
  const tooltip = useRef<HoldTooltip | null>(null);

  // An unheld control has no element here to ask for its document; one in a popout is watched from its first hold.
  useEffect(() => watchTouch(document), []);
  // Every commit: the control can be replaced while the reason stays, and a commit can remove what had focus.
  useEffect(() => {
    let el = (reason && note.current?.previousElementSibling) || null;
    while (el?.matches('input[type="hidden"]')) el = el.previousElementSibling;
    if (tooltip.current?.el === el) {
      tooltip.current?.sync();
      return;
    }
    tooltip.current?.stop();
    target.current = el;
    tooltip.current = el && openHoldTooltip(el, opener.current);
  });
  useEffect(() => () => {
    tooltip.current?.stop();
    tooltip.current = null;
  }, []);

  return {
    describedBy: teller ?? (reason ? id : undefined),
    tells: !!reason,
    wrap: (node) => (
      <>
        {node}
        {reason && <span ref={note} id={id} hidden>{reason}</span>}
        {reason && <Tooltip triggerRef={target as RefObject<Element>} open={open} onOpenChange={(next) => tooltip.current?.bubble(next)}><span>{reason}</span></Tooltip>}
      </>
    ),
  };
}

/** Joins `aria-describedby` id lists, leaving out the missing ones and any id named twice. */
export function describedBy(...ids: (string | undefined)[]): string | undefined {
  const joined = [...new Set(ids.flatMap((list) => list?.split(/\s+/) ?? []).filter(Boolean))].join(' ');
  return joined || undefined;
}

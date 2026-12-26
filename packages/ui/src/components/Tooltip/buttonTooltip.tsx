import { cloneElement, type DOMAttributes, type ReactElement, type ReactNode, type SyntheticEvent } from 'react';
import { controlAccess, NO_HOLD, type ControlAccess } from '@weasel-js/ui-logic';
import { Focusable } from './Focusable';
import { Tooltip, TooltipTrigger } from './Tooltip';
import { useDisabled, useReadOnly, type HoldProps } from '../Disabled';
import { useReasonTeller } from '../Disabled/Disabled';
import { describedBy } from '../Disabled/HoldReason';
import { droppedHeldHandlers } from '../Disabled/heldHandlers';

/** The tooltip fields a button, a segment, or a select carries. */
export interface TooltipFields {
  /** Tooltip content. Overrides the name-plus-`shortcut` default. */
  tooltip?: ReactNode;
  /** Shortcut hint shown in the tooltip as `Name (⌘Z)`, the way `ActionButton`
   *  shows its own. The name is `ariaLabel`, else a string `label`. */
  shortcut?: string;
}

/** What a button's tooltip is built from. */
export interface TooltipParts extends TooltipFields {
  label?: ReactNode;
  ariaLabel?: string;
  /** What the tooltip reads in place of the name, before the shortcut. */
  description?: string;
}

/** `text` as an element, which the tooltip does not read as markdown. */
export const literal = (text: string, key: string): ReactElement => <span key={key}>{text}</span>;

/** Tooltip content for an item, or `undefined` for none. Its `description` and `tooltip` are read as markdown; its name
 *  (`ariaLabel`, else a string `label`), the `reason` it is held for (disabled or read-only), and its `shortcut` are
 *  plain text, so each is an element the tooltip reads as written. */
export function tooltipContent(item: TooltipParts & { reason?: string }): ReactNode | undefined {
  const label = item.ariaLabel ?? (typeof item.label === 'string' ? item.label : undefined);
  const name: ReactNode = item.description || (label ? literal(label, 'name') : undefined);
  if (item.reason) {
    const why = literal(item.reason, 'reason');
    return name ? [name, ': ', why] : why;
  }
  if (item.tooltip !== undefined) return item.tooltip;
  if (!item.shortcut) return item.description || undefined;
  const key = literal(item.shortcut, 'shortcut');
  return name ? [name, ' (', key, ')'] : key;
}

type ButtonElement = ReactElement<DOMAttributes<HTMLButtonElement> & { disabled?: boolean; 'aria-describedby'?: string }, 'button'>;

const refuse = (e: SyntheticEvent) => e.preventDefault();

/** `button` held by `aria-disabled` or `data-readonly`, since native `disabled` takes it out of hover and focus and
 *  so out of its tooltip's reach. It drops every press and drag handler, capture phase included, and keeps its focus,
 *  hover and key handlers. The arrow keys of a toolbar, menu, listbox or tab list land on it, where its reason is
 *  read, unless the container passes `useRovingTabIndex` `disabled: 'skip'`. Stylesheets dim `data-disabled`. */
function stillReachable(button: ButtonElement, access: ControlAccess, teller: string | undefined): ButtonElement {
  return cloneElement(button as ReactElement<Record<string, unknown>>, {
    disabled: false,
    ...(access.state === 'disabled' ? { 'aria-disabled': true, 'data-disabled': '' } : { 'data-readonly': '' }),
    ...(access.reason === undefined ? {} : { 'aria-description': access.reason }),
    ...(teller === undefined ? {} : { 'aria-describedby': describedBy(button.props['aria-describedby'], teller) }),
    ...droppedHeldHandlers(button.props),
    onClick: refuse,
    draggable: undefined,
  }) as ButtonElement;
}

/** Props for {@link ButtonTooltip}. */
export interface ButtonTooltipProps extends HoldProps {
  /** What the tooltip says, while the button is not held for a reason. */
  tip: TooltipParts;
  /** It shows a value, so a read-only scope holds it: a toggle, not an action button. */
  holdsValue?: boolean;
  children: ButtonElement;
}

/** How a button responds, from its own props and the scopes around it. */
export function useButtonAccess({ holdsValue = false, ...own }: HoldProps & { holdsValue?: boolean }): ControlAccess {
  const disabled = useDisabled(own);
  const readOnly = useReadOnly(own);
  return controlAccess(
    { on: disabled.disabled, reason: disabled.reason },
    holdsValue ? { on: readOnly.readOnly, reason: readOnly.reason } : NO_HOLD,
  );
}

/** Wraps a `<button>` in a kit tooltip when there is content for one, and applies its disabled and
 *  read-only state, its own or a scope's. Disabled with no reason, the button is natively disabled and has no
 *  tooltip. Held for a reason, it stays hoverable and focusable, marked `aria-disabled` (or `data-readonly`),
 *  ignores presses, and its tooltip and description say why; where something around it tells the reason already, the
 *  description is that and the tooltip leaves it out. */
export function ButtonTooltip({ tip, children, ...own }: ButtonTooltipProps): ReactElement {
  const held = useButtonAccess(own);
  const teller = useReasonTeller(held.reason);
  const access = { ...held, reason: teller === undefined ? held.reason : undefined };
  const content = tooltipContent({ ...tip, reason: access.reason });
  const off = !access.reachable;
  const button = off ? (cloneElement(children, { disabled: true }) as ButtonElement)
    : access.state === 'enabled' ? children : stillReachable(children, access, teller);
  const none = content === undefined || content === null || content === false;
  // The same wrappers whatever the state and whether there is content, so a button that becomes disabled, or that
  // gains a tooltip, is not remounted and keeps its focus.
  return (
    <TooltipTrigger isDisabled={off || none}>
      <Focusable isDisabled={off}>{button}</Focusable>
      {none ? null : <Tooltip>{content}</Tooltip>}
    </TooltipTrigger>
  );
}

/** {@link ButtonTooltip} for a React Aria trigger (`Button` inside a
 *  `MenuTrigger` or `Select`), which takes the tooltip's hover and focus props
 *  itself and so needs no `Focusable` around it. */
export function TriggerTooltip({ content, disabled, children }: {
  content: ReactNode | undefined;
  disabled?: boolean;
  children: ReactElement;
}): ReactElement {
  const none = content === undefined || content === null || content === false;
  // The same wrapper with or without a tooltip, so a trigger whose tooltip comes or goes is not remounted.
  return (
    <TooltipTrigger isDisabled={disabled || none}>
      {children}
      {!none && <Tooltip>{content}</Tooltip>}
    </TooltipTrigger>
  );
}

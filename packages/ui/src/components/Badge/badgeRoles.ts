import { useEffect, type ReactNode } from 'react';
import { isDev } from '@weasel-js/react';
import { nodeText } from '../../nodeText';

/** The role and name of the element that takes a badge's focus: its root, or its label when that splits off. */
export interface BadgeFocusAttrs {
  role?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/** Which element a badge's root is, whether its label splits off to take the action, and its accessible name. */
export interface BadgeRoles {
  element: 'span' | 'button' | 'a';
  /** A tooltip on a badge that is neither a button nor a link, so the root joins the tab order as `role="img"`. */
  tooltipOnPlainBadge: boolean;
  /** The root is a `<span>` and the label inside it takes the action, the tooltip and the name. */
  split: boolean;
  /** What goes on the element that takes focus, resolved from the badge's props, its root attributes and `labelProps`. */
  focus: BadgeFocusAttrs;
}

interface RoleInputs {
  as?: 'span' | 'button' | 'a';
  href?: string;
  onClick?: () => void;
  onRemove?: () => void;
  tooltip?: ReactNode;
  children: ReactNode;
  'aria-label'?: string;
}

type NameAttrs = BadgeFocusAttrs | undefined;

function chooseElement(props: RoleInputs): 'span' | 'button' | 'a' {
  if (props.as) return props.as;
  if (props.href != null) return 'a';
  if (props.onClick) return 'button';
  return 'span';
}

/**
 * A badge's roles. The name is the badge's `aria-label`, then `labelProps`', then, for a tooltip badge drawn as an
 * image with no `aria-labelledby` from either source, its label's text. `aria-labelledby` goes to the element that takes focus, the root's over `labelProps`'.
 * `img` is only the default role of that element: a caller's role in `labelProps` wins, and unsplit, one on the root.
 */
export function badgeRoles(props: RoleInputs, labelProps?: NameAttrs, domProps?: NameAttrs): BadgeRoles {
  const { onRemove, tooltip, children } = props;
  const element = chooseElement(props);
  const tooltipOnPlainBadge = tooltip != null && element === 'span';
  const split = onRemove != null && (element !== 'span' || tooltip != null);
  const labelledBy = domProps?.['aria-labelledby'] ?? labelProps?.['aria-labelledby'];
  // The label's text is a fallback only: a name the caller gave, by either attribute from either source, wins.
  const ariaLabel = props['aria-label'] ?? labelProps?.['aria-label']
    ?? ((tooltipOnPlainBadge && labelledBy === undefined && nodeText(children).trim()) || undefined);
  const callerRole = split ? labelProps?.role : labelProps?.role ?? domProps?.role;
  const focus: BadgeFocusAttrs = {
    role: callerRole ?? (tooltipOnPlainBadge ? 'img' : undefined),
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
  };
  return { element, tooltipOnPlainBadge, split, focus };
}

let warnedUnnamed = false;

/** Warns once, in development, of a tooltip badge drawn as an image with no name. */
export function useUnnamedImageWarning({ tooltipOnPlainBadge, focus }: BadgeRoles): void {
  const unnamed = tooltipOnPlainBadge && focus.role === 'img' && focus['aria-label'] === undefined && focus['aria-labelledby'] === undefined;
  useEffect(() => {
    if (!unnamed || warnedUnnamed || !isDev()) return;
    warnedUnnamed = true;
    console.warn('weasel: a Badge with a tooltip and no text in its label is a focusable image with no name. Give it `aria-label`.');
  }, [unnamed]);
}

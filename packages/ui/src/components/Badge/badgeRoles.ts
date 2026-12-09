import { useEffect, type ReactNode } from 'react';
import { isDev } from '@weasel-js/react';
import { nodeText } from '../../nodeText';

/** Which element a badge's root is, whether its label splits off to take the action, and its accessible name. */
export interface BadgeRoles {
  element: 'span' | 'button' | 'a';
  /** A tooltip on a badge that is neither a button nor a link, so the root joins the tab order as `role="img"`. */
  tooltipOnPlainBadge: boolean;
  /** The root is a `<span>` and the label inside it takes the action, the tooltip and the name. */
  split: boolean;
  ariaLabel: string | undefined;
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

function chooseElement(props: RoleInputs): 'span' | 'button' | 'a' {
  if (props.as) return props.as;
  if (props.href) return 'a';
  if (props.onClick) return 'button';
  return 'span';
}

export function badgeRoles(props: RoleInputs): BadgeRoles {
  const { onRemove, tooltip, children } = props;
  const element = chooseElement(props);
  const tooltipOnPlainBadge = tooltip != null && element === 'span';
  const split = onRemove != null && (element !== 'span' || tooltip != null);
  const ariaLabel = props['aria-label'] ?? ((tooltipOnPlainBadge && nodeText(children).trim()) || undefined);
  return { element, tooltipOnPlainBadge, split, ariaLabel };
}

let warnedUnnamed = false;

type NameAttrs = { role?: string; 'aria-label'?: string; 'aria-labelledby'?: string } | undefined;

/**
 * Warns once, in development, of a tooltip badge drawn as an image with no name: one whose label has no text and
 * that neither its own attributes nor `labelProps` name.
 */
export function useUnnamedImageWarning(roles: Omit<BadgeRoles, 'element'>, labelProps: NameAttrs, domProps: NameAttrs): void {
  const named = roles.ariaLabel ?? labelProps?.['aria-label'] ?? labelProps?.['aria-labelledby'] ?? domProps?.['aria-labelledby'];
  const unnamed = roles.tooltipOnPlainBadge && named === undefined && (roles.split || domProps?.role === undefined);
  useEffect(() => {
    if (!unnamed || warnedUnnamed || !isDev()) return;
    warnedUnnamed = true;
    console.warn('weasel: a Badge with a tooltip and no text in its label is a focusable image with no name. Give it `aria-label`.');
  }, [unnamed]);
}

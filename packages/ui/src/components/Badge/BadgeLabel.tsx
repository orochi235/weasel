import { useRef, type ComponentProps, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import s from './Badge.module.css';
import { Focusable, Tooltip, TooltipTrigger } from '../Tooltip';
import type { BadgeFocusAttrs } from './badgeRoles';

/** The × that removes a badge. A sibling of the label, never inside a click target. */
export function BadgeRemove({ label = 'Remove', onRemove }: { label?: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      className={s.remove}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onRemove();
      }}
    >
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true" focusable="false">
        <path d="M 2 2 L 8 8 M 8 2 L 2 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    </button>
  );
}

interface BadgeTargetProps {
  /** What the badge would have been at its root: a button, a link, or a plain tooltip trigger. */
  element: 'span' | 'button' | 'a';
  href?: string;
  onClick?: () => void;
  /** The label's role and name, resolved by `badgeRoles`. */
  focus: BadgeFocusAttrs;
  tooltip?: ReactNode;
  /** Called with the label as it takes focus, and with `null` as it loses it. */
  onFocusChange: (owner: Element | null) => void;
  /** Attributes the badge's caller puts on the label; its own handlers run after these. */
  extra?: HTMLAttributes<HTMLElement>;
  children: ReactNode;
}

/**
 * A removable badge's label, carrying the action the badge's root would carry
 * if it could: a root `<button>` or `<a>` may not hold the remove button.
 */
export function BadgeTarget(props: BadgeTargetProps) {
  const { element, href, onClick, focus, tooltip, onFocusChange, extra, children } = props;
  // Space acts on a release whose press this label saw, as a native button does.
  const spaceDown = useRef(false);
  const shared = {
    ...extra,
    className: [s.target, extra?.className].filter(Boolean).join(' '),
    'data-action': element !== 'span' ? '' : undefined,
    'aria-label': focus['aria-label'],
    'aria-labelledby': focus['aria-labelledby'],
    onFocus: (e: FocusEvent<HTMLElement>) => { extra?.onFocus?.(e); onFocusChange(e.currentTarget); },
    onBlur: (e: FocusEvent<HTMLElement>) => { spaceDown.current = false; extra?.onBlur?.(e); onFocusChange(null); },
    onClick: (e: MouseEvent<HTMLElement>) => {
      extra?.onClick?.(e);
      if (!e.defaultPrevented) onClick?.();
    },
  };
  const onOwnKey = (key: string, act: (e: KeyboardEvent) => void) => (e: KeyboardEvent) => {
    if (e.key === key && e.target === e.currentTarget) act(e);
  };
  let target: ComponentProps<typeof Focusable>['children'];
  if (element === 'a') {
    target = <a {...shared} role={focus.role} href={href}>{children}</a>;
  } else if (element === 'button') {
    target = (
      // biome-ignore lint/a11y/useSemanticElements: the label wraps with the badge's text, and a <button> is an atomic inline-block that cannot.
      <span
        {...shared}
        role={focus.role ?? 'button'}
        tabIndex={extra?.tabIndex ?? 0}
        onKeyDown={(e) => {
          extra?.onKeyDown?.(e);
          if (e.defaultPrevented) return;
          // A key clicks, as on a native button, so the caller's own onClick sees it and may cancel it.
          onOwnKey('Enter', () => e.currentTarget.click())(e);
          // Space acts on release, as a native button does; held, it must not scroll the page.
          onOwnKey(' ', (ev) => { ev.preventDefault(); spaceDown.current = true; })(e);
        }}
        onKeyUp={(e) => {
          extra?.onKeyUp?.(e);
          if (e.key !== ' ') return;
          const pressed = spaceDown.current;
          spaceDown.current = false;
          if (pressed && !e.defaultPrevented) onOwnKey(' ', () => e.currentTarget.click())(e);
        }}
      >
        {children}
      </span>
    );
  } else {
    target = <span {...shared} role={focus.role ?? 'img'}>{children}</span>;
  }
  if (tooltip == null) return target;
  return (
    <TooltipTrigger>
      <Focusable>{target}</Focusable>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  );
}

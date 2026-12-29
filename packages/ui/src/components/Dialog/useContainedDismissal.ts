import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';
import { useInteractOutside } from 'react-aria';
import type { ContainedModalProps } from './ContainedModal';

const roots = new WeakMap<Element, RefObject<HTMLElement | null>[]>();
const POPUP = '[data-trigger], [role="dialog"], [role="menu"], [role="listbox"]';

export function useContainedDismissal(
  { root, dismissable, keyboardDismissDisabled, shouldCloseOnInteractOutside }: ContainedModalProps,
  modal: RefObject<HTMLDivElement | null>,
  layer: HTMLElement | null,
  owner: string,
  open: boolean,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const stack = roots.get(root) ?? [];
    roots.set(root, stack);
    stack.push(modal);
    return () => {
      const at = stack.indexOf(modal);
      if (at >= 0) stack.splice(at, 1);
      if (stack.length === 0) roots.delete(root);
    };
  }, [root, modal, open]);

  const canDismiss = () => roots.get(root)?.at(-1) === modal
    && !layer?.querySelector(POPUP)
    && !root.querySelector(`:scope > [data-weasel-overlay-owner~="${CSS.escape(owner)}"]:is(${POPUP}), :scope > [data-weasel-overlay-owner~="${CSS.escape(owner)}"] :is(${POPUP})`);
  const startedHere = useRef(false);
  const allows = (event: PointerEvent) => {
    const target = event.composedPath()[0];
    return target instanceof Element && root.contains(target) && !layer?.contains(target)
      && (shouldCloseOnInteractOutside?.(target) ?? true);
  };
  useInteractOutside({
    ref: modal,
    isDisabled: !open || !dismissable || layer === null,
    onInteractOutsideStart: (event) => { startedHere.current = canDismiss() && allows(event); },
    onInteractOutside: (event) => {
      if (startedHere.current && canDismiss() && allows(event)) close();
      startedHere.current = false;
    },
  });

  return (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing
      || keyboardDismissDisabled || !event.currentTarget.contains(event.target as Node) || !canDismiss()) return;
    event.stopPropagation();
    event.preventDefault();
    close();
  };
}

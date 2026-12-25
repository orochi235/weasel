import {
  forwardRef, useEffect, useRef,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FocusScope, mergeProps, useFocusManager, useOverlay } from 'react-aria';
import { OverlayTriggerStateContext, type ModalRenderProps } from 'react-aria-components';
import { claimAttribute } from '@weasel-js/react';
import type { Claim } from '@weasel-js/registry';
import { useOpenState } from './useOpenState';

/** Props for {@link ContainedModal}. */
export interface ContainedModalProps {
  /** The element standing in for the viewport. */
  root: Element;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  dismissable?: boolean;
  keyboardDismissDisabled?: boolean;
  /** Whether a press on `element` outside the modal may close it. Only a press inside `root` ever does. */
  shouldCloseOnInteractOutside?: (element: Element) => boolean;
  overlayClassName: string;
  modalClassName: string;
  modalProps?: HTMLAttributes<HTMLDivElement>;
  /** DOM attributes and handlers for the overlay, as `ModalOverlay` takes them. */
  overlayProps?: HTMLAttributes<HTMLDivElement>;
  /** The overlay's style, or a function of its state, as `ModalOverlay` takes it. */
  overlayStyle?: CSSProperties | ((values: ModalRenderProps & { defaultStyle: CSSProperties }) => CSSProperties | undefined);
  isEntering?: boolean;
  isExiting?: boolean;
  children: ReactNode;
}

/**
 * Makes inert every element under `root` that does not hold `keep`, including one that joins later, until the
 * returned undo. An element another modal, or a lightbox, also holds inert stays so until the last of them lets go.
 * Elements that were inert by some other hand are left as they were, and so are overlays
 * (`data-weasel-overlay`) that follow `keep`'s branch, which sit above the modal: a popover it opens, or a modal
 * stacked on it, opened later or in the same render. An overlay before it sits beneath the modal and goes inert with
 * the rest.
 */
export function inertOutside(root: Element, keep: Element): () => void {
  const made = new Map<Node, Claim<string>>();
  const hold = (el: Element) => {
    if (!made.has(el)) made.set(el, claimAttribute(el, 'inert', ''));
  };
  const release = (el: Node) => {
    made.get(el)?.release();
    made.delete(el);
  };
  const settle = (parent: Element) => {
    const children = Array.from(parent.children);
    const branch = children.find((child) => child.contains(keep));
    let above = false;
    for (const child of children) {
      if (!branch || child === branch || (above && child.hasAttribute('data-weasel-overlay'))) release(child);
      else hold(child);
      if (child === branch) above = true;
    }
  };
  const parents: Element[] = [];
  for (let node: Element | null = keep; node && node !== root; node = node.parentElement) {
    if (!node.parentElement) break;
    parents.push(node.parentElement);
    settle(node.parentElement);
  }
  const observer = new MutationObserver((records) => {
    const changed = new Set<Element>();
    for (const record of records) {
      for (const removed of Array.from(record.removedNodes)) release(removed);
      changed.add(record.target as Element);
    }
    for (const parent of changed) settle(parent);
  });
  for (const parent of parents) observer.observe(parent, { childList: true });
  return () => {
    observer.disconnect();
    for (const el of Array.from(made.keys())) release(el);
  };
}

/** The modal's box, where Tab and Shift+Tab cycle through its own controls. Focus is not otherwise held: `root`'s
 *  inert scrim keeps it from the rest of `root`, and the page outside `root` stays live, keyboard included. */
const CyclingBox = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CyclingBox(props, ref) {
  const manager = useFocusManager();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || !manager) return;
    // A popover portaled from inside the modal bubbles here through React, and keeps its own Tab.
    if (!e.currentTarget.contains(e.target as Node)) return;
    e.preventDefault();
    if (e.shiftKey) manager.focusPrevious({ wrap: true, tabbable: true });
    else manager.focusNext({ wrap: true, tabbable: true });
  };
  return <div {...mergeProps(props, { onKeyDown })} ref={ref} />;
});

/**
 * A modal whose viewport is `root`: it covers `root`, keeps Tab inside itself, closes on Escape, and makes inert only what
 * `root` holds. React Aria's modal hides the whole document and locks its scrolling, with no way to scope either.
 */
export function ContainedModal(props: ContainedModalProps) {
  const { root, dismissable = false, keyboardDismissDisabled = false, overlayClassName, modalClassName } = props;
  const state = useOpenState(props);
  const overlay = useRef<HTMLDivElement>(null);
  const modal = useRef<HTMLDivElement>(null);
  const { overlayProps, underlayProps } = useOverlay(
    {
      isOpen: state.isOpen, onClose: state.close, isDismissable: dismissable, isKeyboardDismissDisabled: keyboardDismissDisabled,
      shouldCloseOnInteractOutside: (el) => root.contains(el) && (props.shouldCloseOnInteractOutside?.(el) ?? true),
    },
    modal,
  );

  useEffect(() => {
    if (!state.isOpen || !overlay.current) return;
    return inertOutside(root, overlay.current);
  }, [state.isOpen, root]);

  if (!state.isOpen) return null;
  const { isEntering = false, isExiting = false, overlayStyle } = props;
  const style = typeof overlayStyle === 'function' ? overlayStyle({ isEntering, isExiting, state, defaultStyle: {} }) : overlayStyle;
  return createPortal(
    <div
      {...mergeProps(props.overlayProps, underlayProps)}
      ref={overlay}
      className={overlayClassName}
      style={style}
      data-weasel-overlay=""
      data-contained=""
      data-entering={isEntering || undefined}
      data-exiting={isExiting || undefined}
    >
      <FocusScope restoreFocus autoFocus>
        <CyclingBox ref={modal} className={modalClassName} {...props.modalProps} {...overlayProps}>
          <OverlayTriggerStateContext.Provider value={state}>{props.children}</OverlayTriggerStateContext.Provider>
        </CyclingBox>
      </FocusScope>
    </div>,
    root,
  );
}

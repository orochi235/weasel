import {
  forwardRef, useContext, useEffect, useMemo, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FocusScope, mergeProps, useFocusManager, useOverlay } from 'react-aria';
import { OverlayTriggerStateContext, type ModalRenderProps } from 'react-aria-components';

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

/** Open state, controlled by `open` when it is given, in the shape React Aria's dialog reads its `close` from.
 *  Given neither `open` nor `defaultOpen`, an enclosing `<DialogTrigger>`'s state, as React Aria's modal reads it. */
function useOpenState({ open: controlled, defaultOpen, onOpenChange }: ContainedModalProps) {
  const trigger = useContext(OverlayTriggerStateContext);
  const [own, setOwn] = useState(defaultOpen ?? false);
  const open = controlled ?? own;
  const local = useMemo(() => {
    const setOpen = (next: boolean) => {
      if (controlled === undefined) setOwn(next);
      if (next !== open) onOpenChange?.(next);
    };
    return {
      isOpen: open,
      setOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      toggle: () => setOpen(!open),
      point: null,
      setPoint: () => {},
    };
  }, [open, controlled, onOpenChange]);
  return controlled === undefined && defaultOpen === undefined && trigger ? trigger : local;
}

/** How many holds made each element inert. One modal stacked on another inerts what the first already did, and
 *  the element comes free only when the last of them lets go. */
const holds = new WeakMap<Element, number>();

/**
 * Makes inert every element under `root` that does not hold `keep`, including one that joins later, until the
 * returned undo. Elements that were inert by some other hand are left as they were, and so are overlays
 * (`data-weasel-overlay`) that follow `keep`'s branch, which sit above the modal: a popover it opens, or a modal
 * stacked on it, opened later or in the same render. An overlay before it sits beneath the modal and goes inert with
 * the rest.
 */
export function inertOutside(root: Element, keep: Element): () => void {
  const made = new Set<Element>();
  const hold = (el: Element) => {
    if (made.has(el)) return;
    const n = holds.get(el);
    if (n === undefined && el.hasAttribute('inert')) return;
    holds.set(el, (n ?? 0) + 1);
    if (n === undefined) el.setAttribute('inert', '');
    made.add(el);
  };
  const release = (el: Element) => {
    if (!made.delete(el)) return;
    const n = holds.get(el) ?? 1;
    if (n > 1) {
      holds.set(el, n - 1);
    } else {
      holds.delete(el);
      el.removeAttribute('inert');
    }
  };
  const isOverlay = (el: Element) => el.hasAttribute('data-weasel-overlay');
  const parents: Element[] = [];
  for (let node: Element | null = keep; node && node !== root; node = node.parentElement) {
    const parent: Element | null = node.parentElement;
    if (!parent) break;
    parents.push(parent);
    let above = false;
    for (const sibling of Array.from<Element>(parent.children)) {
      if (sibling === node) above = true;
      else if (!(above && isOverlay(sibling))) hold(sibling);
    }
  }
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      for (const removed of Array.from(r.removedNodes)) {
        if (removed instanceof Element) release(removed);
      }
      for (const added of Array.from(r.addedNodes)) {
        if (added instanceof Element && !added.contains(keep) && !isOverlay(added)) hold(added);
      }
    }
  });
  for (const parent of parents) observer.observe(parent, { childList: true });
  return () => {
    observer.disconnect();
    for (const el of Array.from(made)) release(el);
  };
}

/** The modal's box, where Tab and Shift+Tab cycle through its own controls. Focus is not otherwise held: `root`'s
 *  inert scrim keeps it from the rest of `root`, and the page outside `root` stays live, keyboard included. */
const CyclingBox = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CyclingBox(props, ref) {
  const manager = useFocusManager();
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey || !manager) return;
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

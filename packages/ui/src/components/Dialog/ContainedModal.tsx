import {
  forwardRef, useEffect, useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { FocusScope, mergeProps, useFocusManager } from 'react-aria';
import { OverlayTriggerStateContext, type ModalRenderProps } from 'react-aria-components';
import { inertOutside } from '@weasel-js/react';
import { ModalStateContext, useOpenState } from './useOpenState';
import { useContainedDismissal } from './useContainedDismissal';
import s from './Dialog.module.css';
import { OverlayOwner, useOverlayMark } from '../../overlays/overlayOwner';
import { holdContainedToastHost } from '../../overlays/toastModalHost';
import { ReactAriaPortalProvider } from '../../overlays/portalHost';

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
  const overlayMark = useOverlayMark();
  const { root, overlayClassName, modalClassName } = props;
  const owner = useId();
  const state = useOpenState(props);
  const overlay = useRef<HTMLDivElement>(null);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const modal = useRef<HTMLDivElement>(null);
  const dismissOnEscape = useContainedDismissal(props, modal, layer, owner, state.isOpen, state.close);

  useLayoutEffect(() => {
    const content = modal.current;
    return state.isOpen && content ? holdContainedToastHost(root, content) : undefined;
  }, [state.isOpen, root]);

  useEffect(() => {
    if (!state.isOpen || !overlay.current) return;
    return inertOutside([overlay.current], root);
  }, [state.isOpen, root]);

  if (!state.isOpen) return null;
  const { isEntering = false, isExiting = false, overlayStyle } = props;
  const style = typeof overlayStyle === 'function' ? overlayStyle({ isEntering, isExiting, state, defaultStyle: {} }) : overlayStyle;
  return createPortal(
    <div
      {...props.overlayProps}
      ref={overlay}
      className={overlayClassName}
      style={style}
      {...overlayMark}
      data-contained=""
      data-entering={isEntering || undefined}
      data-exiting={isExiting || undefined}
    >
      <FocusScope restoreFocus autoFocus>
        <CyclingBox ref={modal} className={modalClassName} {...props.modalProps} onKeyDown={dismissOnEscape}>
          <OverlayTriggerStateContext.Provider value={state}>
            <ModalStateContext.Provider value={state}>
              {layer && <ReactAriaPortalProvider container={layer}>
                <OverlayOwner owner={owner}>{props.children}</OverlayOwner>
              </ReactAriaPortalProvider>}
            </ModalStateContext.Provider>
          </OverlayTriggerStateContext.Provider>
        </CyclingBox>
        <div className={s.childOverlays} ref={setLayer} />
      </FocusScope>
    </div>,
    root,
  );
}

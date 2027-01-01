import { useContext, useEffect, useId, type ReactNode } from 'react';
import {
  DEFAULT_SLOT,
  Modal as RACModal,
  ModalOverlay,
  OverlayTriggerStateContext,
  Dialog as RACDialog,
  Heading,
  HeadingContext,
  type ModalOverlayProps,
  type DialogProps as RACDialogProps,
} from 'react-aria-components';
import { filterDOMProps } from 'react-aria/filterDOMProps';
import { CONTAINED_UNHELD_OVERLAY_PROPS, useContainedRoot, useOverlayPortal, type OverlayPortalProps, type WithoutPortalTarget } from '../../overlays/portalHost';
import { shows } from '../Field/fieldSemantics';
import { ModalStateContext, useDialogTriggerState, useTriggerOpenChange } from './useOpenState';
import { ContainedModal } from './ContainedModal';
import { Button, CLOSE_BUTTON_PROPS } from '../Button';
import { type AppearanceAttrs, type AppearanceProps, useAppearance } from '../appearance';
import s from './Dialog.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** Props for {@link Dialog}, on top of React Aria's `ModalOverlay` props. */
export type DialogProps = Omit<
  WithoutPortalTarget<ModalOverlayProps>,
  'children' | 'className' | 'isOpen' | 'isDismissable' | 'isKeyboardDismissDisabled'
> &
  OverlayPortalProps &
  AppearanceProps & {
    /** Whether the dialog is open, controlled; pairs with `onOpenChange`. */
    open?: boolean;
    /** ID of the outermost element: the overlay when modal, or the box when inline. */
    id?: string;
    /** A click outside closes it. Default false. */
    dismissable?: boolean;
    /** Escape does not close it. Default false. */
    keyboardDismissDisabled?: boolean;
    /** Heading rendered in the dialog's header, which stays put while the body scrolls. Omitted, the dialog has no
     *  heading, so name it with `aria-label`; children always go in the scrolling body. */
    title?: ReactNode;
    /** Show the built-in close button. Defaults to true when `onOpenChange`
     *  is wired so the user has an escape hatch. Controlled dialogs require `onOpenChange`. */
    showCloseButton?: boolean;
    /** Body content. */
    children?: ReactNode;
    /** Footer slot — typically action buttons. */
    footer?: ReactNode;
    /** The dialog's accessible name, where `title` is not plain text. */
    'aria-label'?: string;
    'aria-labelledby'?: string;
    /** ARIA role. Defaults to `dialog`. Use `alertdialog` for confirms. */
    role?: RACDialogProps['role'];
    /** Class applied to the modal box (inside the overlay). */
    className?: string;
    /** Draw the dialog's box where it is rendered, in the page's flow: no
     *  overlay, portal, focus trap or scroll lock, and `open` is ignored. For
     *  showing what a dialog looks like — a preview, a story, a document. */
    inline?: boolean;
    /** Class applied to the scrolling body. For content that owns its own
     *  scrolling — a form with a fixed navigation rail beside a scrolling
     *  pane — this is where the body's padding and overflow come off. */
    bodyClassName?: string;
  };

/**
 * Modal dialog wrapping React Aria. Supplies a default header (title +
 * close), scrollable body, and footer slot. Pass `open` + `onOpenChange`
 * for controlled visibility, or omit both and use a `<DialogTrigger>` from
 * `react-aria-components` upstream of this component.
 *
 * Escape, focus trap, and scroll lock all come from the underlying
 * primitives. A click outside closes it only with `dismissable`. The appearance props work as on `<PropertyPanel>`:
 * a destructive confirm is `grade="danger"`.
 */
export function Dialog(props: DialogProps) {
  const trigger = useDialogTriggerState();
  const overlayMark = useOverlayMark();
  const {
    title,
    showCloseButton,
    children,
    footer,
    role = 'dialog',
    className,
    bodyClassName,
    inline = false,
    'aria-label': ariaLabel,
    'aria-labelledby': labelledBy,
    open,
    dismissable,
    keyboardDismissDisabled,
    onOpenChange,
    portalContainer,
    stance,
    grade,
    emphasis,
    tint,
    ...rest
  } = props;
  const appearance = useAppearance({ stance, grade, emphasis, tint });

  const canClose = Boolean(onOpenChange) || (!inline && open === undefined);
  const showClose = canClose && (showCloseButton ?? Boolean(onOpenChange));
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const containedRoot = useContainedRoot(portalContainer);
  const triggerOpen = !inline && !containedRoot && open === undefined && rest.defaultOpen === undefined
    ? trigger?.isOpen : undefined;
  useTriggerOpenChange(triggerOpen, onOpenChange);
  const unheld = containedRoot ? CONTAINED_UNHELD_OVERLAY_PROPS.filter((k) => rest[k] !== undefined).join(', ') : '';
  useEffect(() => {
    if (unheld) console.warn(`weasel: a Dialog in a contained portal has no exit animation or custom render, so it ignores ${unheld}.`);
  }, [unheld]);
  const titled = shows(title);
  const box = (close: () => void) => (
    <>
      {(titled || showClose) && (
        <header className={s.header}>
          {titled && (
            <Heading slot="title" className={s.title}>{title}</Heading>
          )}
          {showClose && (
            <Button {...CLOSE_BUTTON_PROPS} aria-label="Close dialog" onClick={close} />
          )}
        </header>
      )}
      <div className={[s.body, bodyClassName].filter(Boolean).join(' ')}>{children}</div>
      {shows(footer) && <footer className={s.footer}>{footer}</footer>}
    </>
  );
  if (inline) {
    return (
      <InlineDialog boxProps={filterDOMProps(rest, { global: true })} role={role} aria-label={ariaLabel} aria-labelledby={labelledBy} titled={titled} className={className} appearance={appearance}>
        {box(() => onOpenChange?.(false))}
      </InlineDialog>
    );
  }

  if (containedRoot) {
    return (
      <ContainedModal
        root={containedRoot}
        open={open}
        defaultOpen={rest.defaultOpen}
        onOpenChange={onOpenChange}
        dismissable={dismissable}
        keyboardDismissDisabled={keyboardDismissDisabled}
        shouldCloseOnInteractOutside={rest.shouldCloseOnInteractOutside}
        overlayClassName={s.overlay}
        modalClassName={[s.modal, className].filter(Boolean).join(' ')}
        modalProps={appearance}
        overlayProps={filterDOMProps(rest, { global: true })}
        overlayStyle={rest.style}
        isEntering={rest.isEntering}
        isExiting={rest.isExiting}
      >
        <RACDialog role={role} className={s.dialog} aria-label={ariaLabel} aria-labelledby={labelledBy}>
          {({ close }) => box(close)}
        </RACDialog>
      </ContainedModal>
    );
  }

  return (
    <>
      {anchor}
      {ready && provide(
        <OverlayTriggerStateContext.Provider value={trigger}>
          <ModalOverlay
            {...rest}
            isOpen={open}
            isDismissable={dismissable}
            isKeyboardDismissDisabled={keyboardDismissDisabled}
            onOpenChange={triggerOpen === undefined ? onOpenChange : undefined}
            className={s.overlay}
            {...overlayMark}
          >
            <RACModal className={[s.modal, className].filter(Boolean).join(' ')} {...appearance}>
              <RACDialog role={role} className={s.dialog} aria-label={ariaLabel} aria-labelledby={labelledBy}>
                {({ close }) => <ModalContent>{box(close)}</ModalContent>}
              </RACDialog>
            </RACModal>
          </ModalOverlay>
        </OverlayTriggerStateContext.Provider>
      )}
    </>
  );
}

function ModalContent({ children }: { children: ReactNode }) {
  const state = useContext(OverlayTriggerStateContext);
  return <ModalStateContext.Provider value={state}>{children}</ModalStateContext.Provider>;
}

/** A dialog's box drawn in the page's flow. A plain element with the dialog's role rather than React Aria's dialog,
 *  which takes focus when it mounts: a preview appearing beside a field must leave the user typing there. */
function InlineDialog({ boxProps, role, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, titled, className, appearance, children }: {
  boxProps: ReturnType<typeof filterDOMProps>;
  role: RACDialogProps['role'];
  'aria-label': string | undefined;
  'aria-labelledby': string | undefined;
  titled: boolean;
  className: string | undefined;
  appearance: AppearanceAttrs;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <div {...boxProps} className={[s.modal, s.inline, className].filter(Boolean).join(' ')} {...appearance}>
      <section role={role} className={s.dialog} aria-label={ariaLabel} aria-labelledby={labelledBy ?? (ariaLabel || !titled ? undefined : titleId)}>
        <HeadingContext.Provider value={{ slots: { [DEFAULT_SLOT]: {}, title: { id: titleId, level: 2 } } }}>
          {children}
        </HeadingContext.Provider>
      </section>
    </div>
  );
}

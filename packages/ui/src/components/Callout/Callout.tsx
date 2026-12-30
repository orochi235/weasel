import { useContext, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  composeRenderProps,
  DialogTrigger,
  OverlayArrow,
  Dialog as RACDialog,
  OverlayTriggerStateContext,
  PopoverContext,
} from 'react-aria-components';
import { Popover, type PopoverProps } from '../Popover';
import { useOverlayPortal, type OverlayPortalProps, type WithoutPortalTarget } from '../../overlays/portalHost';
import { type AppearanceProps, useAppearance } from '../appearance';
import { useCalloutDismissal, useTriggerOpenChange } from './useCalloutDismissal';
import { RectAnchor, useAnchorNudge } from '../../overlays/rectAnchor';
import { CalloutBody } from './CalloutBody';
import { useDialogTriggerState, useOpenState } from '../Dialog/useOpenState';
import { shows } from '../Field/fieldSemantics';
import s from './Callout.module.css';
import type { Rect } from '@weasel-js/geom';
import { useOverlayMark } from '../../overlays/overlayOwner';

/**
 * Composition wrapper for press-to-open callouts:
 * `<CalloutTrigger><Pressable>…</Pressable><Callout>…</Callout></CalloutTrigger>`.
 * Re-exported RAC DialogTrigger — a trigger that is not from React Aria, like
 * the kit `Button`, goes in ui's `<Pressable>`.
 * In composed mode, put `defaultOpen` on `CalloutTrigger`, not `Callout` —
 * RAC detaches to local open state on the trigger, not the popover.
 */
export { DialogTrigger as CalloutTrigger };

/** Props for {@link Callout}, on top of React Aria's `Popover` props. */
export type CalloutProps = Omit<
  WithoutPortalTarget<PopoverProps>,
  'children' | 'className' | 'isNonModal' | 'triggerRef'
> &
  OverlayPortalProps &
  AppearanceProps & {
  children?: ReactNode;
  className?: string;
  /** Optional heading rendered above the body. */
  title?: ReactNode;
  /** Footer slot — typically action buttons. */
  footer?: ReactNode;
  /**
   * `true` — blocks interaction with the rest of the app until dismissed;
   * inner dialog is `role="alertdialog"`. `false` (default) — non-blocking:
   * the app stays interactive; Esc / outside click / close button dismiss.
   */
  modal?: boolean;
  /**
   * Show the close button. Defaults to `!modal`. It closes the callout as
   * Escape does: under a `CalloutTrigger` through the trigger's state, with
   * `defaultOpen` alone through the open state the callout holds, and with
   * `open` by reporting `onOpenChange(false)` for the owner to apply.
   */
  showCloseButton?: boolean;
  /**
   * The user asked for this callout to go away — the close button, or an
   * Escape that closes it. An Escape that something inside the callout took,
   * like an open menu's, is not one.
   *
   * Distinct from `onOpenChange`, which a non-modal popover *also* fires when
   * interaction or focus merely leaves it. On a canvas that's every click on
   * the artwork, so a consumer that pins `open` and treats `onOpenChange`
   * as dismissal retires messages nobody read. Use this instead: it fires
   * only on a deliberate act, and never on incidental focus loss.
   */
  onDismiss?: () => void;
  /** Anchor to an arbitrary element (programmatic use, with `open`). */
  triggerRef?: RefObject<Element | null>;
  /**
   * Anchor to a client-coordinate rect — e.g. a scene node's on-screen box.
   * The callout re-anchors whenever this rect changes, so a consumer that
   * recomputes it on pan, zoom, or scene edits keeps the arrow on its target.
   * Takes precedence over `triggerRef`.
   */
    anchorRect?: Rect;
  };

/**
 * Anchored callout with an arrow pointing at its source — a trigger
 * element, an arbitrary `triggerRef`, or a client-space `anchorRect`.
 * Wraps React Aria Popover + Dialog; positioning, collision flipping, and
 * focus behavior come from the underlying primitives, and Escape and outside
 * presses are handled here.
 */
export function Callout(props: CalloutProps) {
  const overlayMark = useOverlayMark();
  const {
    children,
    className,
    title,
    footer,
    stance,
    grade,
    emphasis,
    tint,
    modal = false,
    showCloseButton,
    onDismiss,
    triggerRef,
    anchorRect,
    placement = 'top',
    offset = 12,
    maxHeight = 400,
    open,
    defaultOpen,
    onOpenChange,
    shouldCloseOnInteractOutside,
    isKeyboardDismissDisabled,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    portalContainer,
    ...rest
  } = props;
  const anchorRef = useRef<HTMLSpanElement>(null);
  const appearance = useAppearance({ stance, grade, emphasis, tint });
  const { anchor: portalAnchor, provide, ready } = useOverlayPortal(portalContainer);
  const showClose = showCloseButton ?? !modal;
  // The popover runs on an enclosing trigger's state only when given no open state of its own, as React Aria's does;
  // otherwise that state may be another overlay's (a kit Dialog's), which the callout's close must not reach. Either
  // way the popover, its dialog and the close button all run on the one state, which reports `onOpenChange` itself
  // unless it is the trigger's.
  const outer = useDialogTriggerState();
  const composed = open === undefined && defaultOpen === undefined && outer !== null;
  const state = useOpenState({ open, defaultOpen, onOpenChange });
  // A `CalloutTrigger`'s element, whose press toggles the callout through the trigger's state, when it runs on that.
  const triggerOfComposed = (useContext(PopoverContext) as { triggerRef?: RefObject<Element | null> } | null)?.triggerRef;
  const [popover, setPopover] = useState<HTMLElement | null>(null);
  const { watched, keysProps } = useCalloutDismissal({
    state,
    onDismiss,
    modal,
    popover,
    trigger: anchorRect !== undefined ? undefined : (triggerRef ?? (composed ? triggerOfComposed : undefined)),
    isKeyboardDismissDisabled,
    shouldCloseOnInteractOutside,
  });
  useTriggerOpenChange(composed ? watched.isOpen : undefined, onOpenChange);
  const titleId = useId();
  const titled = shows(title);
  const nudge = useAnchorNudge(anchorRect);
  // The consumer's label first, the heading only when none is given.
  const labelledby = ariaLabelledby ?? (ariaLabel === undefined && titled ? titleId : undefined);
  // RAC's popover role-heuristic misses alertdialog; label the outer role
  // it stamps. Upstream: react-spectrum Popover.mjs querySelector('[role=dialog]').
  const popoverAriaLabelledby = modal ? labelledby : ariaLabelledby;
  return (
    <>
      {portalAnchor}
      {/* Harmless while closed — RAC reads the ref only when the popover is open. */}
      {anchorRect !== undefined && <RectAnchor rect={anchorRect} nudge={nudge} anchorRef={anchorRef} />}
      {ready && provide(
        <OverlayTriggerStateContext.Provider value={watched}>
          <Popover
            {...rest}
            ref={setPopover}
            // The callout handles Escape itself, so the close and its report are one act.
            isKeyboardDismissDisabled
            triggerRef={anchorRect !== undefined ? anchorRef : triggerRef}
            isNonModal={!modal}
            placement={placement}
            offset={offset}
            maxHeight={maxHeight}
            shouldCloseOnInteractOutside={
              shouldCloseOnInteractOutside ?? (modal ? () => false : undefined)
            }
            aria-label={modal ? ariaLabel : undefined}
            aria-labelledby={popoverAriaLabelledby}
            className={[s.popover, className].filter(Boolean).join(' ')}
            {...appearance}
            style={appearance.style ? composeRenderProps(rest.style, (own) => ({ ...appearance.style, ...own })) : rest.style}
            {...overlayMark}
          >
            <OverlayArrow className={s.arrow}>
              <span className={s.tip} aria-hidden="true" />
            </OverlayArrow>
            {/* React Aria's Dialog drops handlers it doesn't know, so the callout's own go on an element of its own. */}
            <div className={s.keys} {...keysProps}>
              <CalloutDialog modal={modal} aria-label={ariaLabel} aria-labelledby={labelledby}>
                {({ close }) => (
                  <CalloutBody
                    modal={modal} title={title} titleId={titleId} showClose={showClose} footer={footer}
                    onClose={() => {
                      close();
                      onDismiss?.();
                    }}
                  >
                    {children}
                  </CalloutBody>
                )}
              </CalloutDialog>
            </div>
          </Popover>
        </OverlayTriggerStateContext.Provider>
      )}
    </>
  );
}

type CalloutDialogProps = {
  modal: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  children: (renderProps: { close: () => void }) => ReactNode;
};

/**
 * React Aria's Dialog contains focus wherever it is mounted: it flips its overlay's FocusScope to `contain`, which
 * would make a non-modal callout pull focus back from every input clicked outside it. So only a modal callout gets
 * one. A non-modal one is a plain `role="dialog"` that, like React Aria's own non-modal popovers, leaves focus where it
 * was when it opens: a callout that opens because of typing elsewhere must not take the next keystroke.
 */
function CalloutDialog({ modal, children, ...labels }: CalloutDialogProps) {
  const trigger = useContext(OverlayTriggerStateContext);
  if (modal) {
    return (
      <RACDialog role="alertdialog" className={s.dialog} {...labels}>
        {children}
      </RACDialog>
    );
  }
  return (
    <section
      role="dialog"
      tabIndex={-1}
      className={s.dialog}
      {...labels}
    >
      {children({ close: () => trigger?.close() })}
    </section>
  );
}

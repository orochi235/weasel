import { Children, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { mergeProps, mergeRefs, OverlayContainer, useOverlayPosition, useTooltip } from 'react-aria';
import { filterDOMProps } from 'react-aria/filterDOMProps';
import {
  TooltipTrigger as RACTooltipTrigger,
  TooltipContext,
  TooltipTriggerStateContext,
  useContextProps,
  useRenderProps,
  type TooltipProps as RACTooltipProps,
  type TooltipTriggerComponentProps,
  type TooltipTriggerState,
} from 'react-aria-components';
import { targetInBlockUnits } from '../../overlays/blockFrame';
import { frameBoundary, targetInFrame } from '../../overlays/overlayFrame';
import { useOverlayFrame } from '../../overlays/useOverlayFrame';
import { useEnterAnimation, useExitAnimation } from '../../overlays/overlayAnimation';
import {
  useOverlayPortal,
  useReactAriaPortalTarget,
  type OverlayPortalProps,
  type WithoutPortalTarget,
} from '../../overlays/portalHost';
import { RectAnchor, useAnchorNudge } from '../../overlays/rectAnchor';
import { useEscapePassesThrough } from './escapePassesThrough';
import { InlineMarkdown } from '../InlineMarkdown';
import type { Rect } from '@weasel-js/geom';
import { createWarnOnce } from '@weasel-js/registry';
import s from './Tooltip.module.css';
import { useOverlayMark } from '../../overlays/overlayOwner';

const warnOnce = createWarnOnce();

/** How long the pointer rests on a trigger before its tooltip opens, in ms. */
export const TOOLTIP_DELAY_MS = 600;

/** Props for {@link TooltipTrigger}: React Aria's `TooltipTrigger` props, with `open` for its `isOpen`, and `keepEscape`. */
export type TooltipTriggerProps = Omit<TooltipTriggerComponentProps, 'isOpen'> & {
  /** Whether the tooltip is open, controlled; pairs with `defaultOpen` and `onOpenChange`. */
  open?: boolean;
  /** Every Escape while the tooltip is open only closes it, as one pressed on the trigger does: for help
   *  that describes the focused control from elsewhere. Default false. */
  keepEscape?: boolean;
};

/**
 * TooltipTrigger with kit defaults: a {@link TOOLTIP_DELAY_MS} open delay, instant close.
 * Wrap a focusable trigger plus a `<Tooltip>`. Non-RAC triggers (plain
 * `<button>`, a `Badge` etc.) must be wrapped in `Focusable` so
 * hover/focus props reach the DOM node.
 *
 * Escape closes an open tooltip. Pressed on its trigger, that is all it does;
 * pressed with focus anywhere else — an editor, the canvas — it also reaches
 * whatever it was pressed in.
 */
export function TooltipTrigger(props: TooltipTriggerProps) {
  const { delay = TOOLTIP_DELAY_MS, closeDelay = 0, onOpenChange, keepEscape = false, open: controlled, ...rest } = props;
  const [open, setOpen] = useState(rest.defaultOpen ?? false);
  const trigger = useRef<RefObject<Element | null> | null>(null);
  const closedByEscape = useEscapePassesThrough(!keepEscape && (controlled ?? open), trigger);
  const changed = useCallback((next: boolean) => {
    if (!next) closedByEscape();
    setOpen(next);
    onOpenChange?.(next);
  }, [onOpenChange, closedByEscape]);
  return (
    <RACTooltipTrigger delay={delay} closeDelay={closeDelay} {...rest} {...(controlled !== undefined ? { isOpen: controlled } : {})} onOpenChange={changed}>
      <CloseWhenDisabled disabled={rest.isDisabled ?? false} />
      <TriggerProbe intoRef={trigger} />
      {rest.children}
    </RACTooltipTrigger>
  );
}

/** Keeps `intoRef` on the ref React Aria's trigger hands its tooltip, the trigger's own element, read from the context
 *  directly: a `Tooltip`'s merged props carry its `anchorRect` anchor there instead. */
function TriggerProbe({ intoRef }: { intoRef: { current: RefObject<Element | null> | null } }) {
  const context = useContext(TooltipContext) as { triggerRef?: RefObject<Element | null> } | null;
  const triggerRef = context?.triggerRef ?? null;
  useEffect(() => {
    intoRef.current = triggerRef;
  }, [intoRef, triggerRef]);
  return null;
}

/** Closes the trigger's tooltip while `disabled`: React Aria's `isDisabled` only stops hover and focus opening it,
 *  and leaves one already open showing. */
function CloseWhenDisabled({ disabled }: { disabled: boolean }) {
  const state = useContext(TooltipTriggerStateContext);
  const open = state?.isOpen ?? false;
  useEffect(() => {
    if (disabled && open) state?.close(true);
  }, [disabled, open, state]);
  return null;
}

/** Props for {@link Tooltip}, on top of React Aria's `Tooltip` props. */
export type TooltipProps = Omit<WithoutPortalTarget<RACTooltipProps>, 'children' | 'className' | 'isOpen'> &
  OverlayPortalProps & {
    /** Whether the tooltip is open, controlled, for one used alone; unset, its trigger's state holds it. Inside a
     *  `TooltipTrigger`, control it with the trigger's `open`: given here, the bubble shows while the trigger, which
     *  describes itself by it and lets Escape close it, still reads it as closed. */
    open?: boolean;
    /** Text is read as inline markdown ({@link InlineMarkdown}), adjacent strings and numbers as one
     *  piece and links drawn as their labels; an element is drawn as given. */
    children?: ReactNode;
    className?: string;
    /**
     * Anchor to a client-coordinate rect instead of a trigger — the pointer, say, as a zero-size rect at its client
     * point. The tooltip re-anchors whenever this rect changes, and flips and slides to stay in the viewport as one
     * on a trigger does. Takes precedence over `triggerRef`; pairs with `open`.
     */
    anchorRect?: Rect;
  };

/**
 * Tooltip bubble with an arrow pointing at the trigger. Non-interactive
 * content only (ARIA tooltip semantics). Use inside `<TooltipTrigger>`, or alone with `open` and `anchorRect`.
 *
 * It is placed inside a box drawn at another size as {@link Popover} is: React Aria's own `Tooltip` gives its
 * placement no way to read the trigger or the viewport in the box's px, so this one places itself.
 */
export function Tooltip(props: TooltipProps) {
  const { children, className, placement = 'top', offset = 8, portalContainer, open, anchorRect, ...rest } = props;
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const rectRef = useRef<HTMLSpanElement>(null);
  const nudge = useAnchorNudge(anchorRect);
  return (
    <>
      {anchor}
      {anchorRect !== undefined && <RectAnchor rect={anchorRect} nudge={nudge} anchorRef={rectRef} />}
      {ready && provide(
        <TooltipOverlay
          {...rest}
          {...(anchorRect !== undefined ? { triggerRef: rectRef } : {})}
          {...(open !== undefined ? { isOpen: open } : {})}
          placement={placement}
          offset={offset}
          className={[s.tooltip, className].filter(Boolean).join(' ')}
        >
          {markdownRuns(children)}
        </TooltipOverlay>
      )}
    </>
  );
}

/** Each run of adjacent text children read as one piece of inline markdown, so markup can span an
 *  interpolated value; elements are drawn as given. */
function markdownRuns(children: ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  let text: string | null = null;
  const flush = () => {
    if (text !== null) out.push(<InlineMarkdown key={`md${out.length}`} text={text} links="text" />);
    text = null;
  };
  for (const child of Children.toArray(children)) {
    if (typeof child === 'string' || typeof child === 'number') text = (text ?? '') + String(child);
    else { flush(); out.push(child); }
  }
  flush();
  return out;
}

/** `id` arrives from the trigger, through `TooltipContext`. */
type OverlayProps = Omit<WithoutPortalTarget<RACTooltipProps>, 'children'> & { children: ReactNode; id?: string };

/** The open state a tooltip reads: its trigger's, unless it is given one of its own. */
function useTooltipState(props: OverlayProps): TooltipTriggerState {
  const fromTrigger = useContext(TooltipTriggerStateContext);
  const [uncontrolled, setUncontrolled] = useState(props.defaultOpen ?? false);
  const isOpen = props.isOpen ?? uncontrolled;
  const { onOpenChange } = props;
  const set = useCallback(
    (open: boolean) => {
      setUncontrolled(open);
      onOpenChange?.(open);
    },
    [onOpenChange],
  );
  if (fromTrigger && props.isOpen == null && props.defaultOpen == null) return fromTrigger;
  if (fromTrigger) {
    warnOnce("weasel: a Tooltip inside a TooltipTrigger was given open or defaultOpen, which its trigger never sees, so it neither describes itself by the tooltip nor closes it on Escape. Give them to the TooltipTrigger instead.");
  }
  return { isOpen, shouldSkipAnimation: false, open: () => set(true), close: () => set(false) };
}

function TooltipOverlay(own: OverlayProps) {
  const [props, ref] = useContextProps(own, undefined, TooltipContext);
  const state = useTooltipState(props);
  const { exiting, mounted } = useExitAnimation(ref, state.isOpen);
  const isExiting = props.isExiting || (!state.shouldSkipAnimation && exiting) || false;
  const container = useReactAriaPortalTarget();
  const { frame, hold } = useOverlayFrame(container);
  if (!(state.isOpen || isExiting || (!state.shouldSkipAnimation && mounted))) return null;
  return (
    <OverlayContainer portalContainer={frame ?? undefined}>
      <TooltipBody {...props} state={state} tooltipRef={ref} holdFrame={hold} isExiting={isExiting} frame={frame} />
    </OverlayContainer>
  );
}

function TooltipBody({ state, tooltipRef, holdFrame, frame, ...props }: OverlayProps & {
  state: TooltipTriggerState;
  tooltipRef: RefObject<HTMLDivElement | null>;
  /** Set on the tooltip's element, to keep its overlay frame in the DOM while it is. */
  holdFrame: (el: Element | null) => void;
  /** The overlay frame it is portaled into inside a positioned container, else null. */
  frame: HTMLElement | null;
}) {
  const overlayMark = useOverlayMark();
  const arrowRef = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => mergeRefs<HTMLDivElement>(tooltipRef, holdFrame), [tooltipRef, holdFrame]);
  const getTargetRect = useCallback(
    (target: Element) =>
      frame
        ? targetInFrame(target.getBoundingClientRect(), target, frame)
        : targetInBlockUnits(target.getBoundingClientRect(), tooltipRef.current),
    [tooltipRef, frame],
  );
  const { overlayProps, arrowProps, placement, triggerAnchorPoint } = useOverlayPosition({
    placement: props.placement ?? 'top',
    targetRef: props.triggerRef ?? { current: null },
    overlayRef: tooltipRef,
    arrowRef,
    offset: props.offset,
    crossOffset: props.crossOffset,
    isOpen: state.isOpen,
    arrowBoundaryOffset: props.arrowBoundaryOffset,
    shouldFlip: props.shouldFlip,
    containerPadding: props.containerPadding,
    boundaryElement: frame ? frameBoundary(frame) : undefined,
    onClose: () => state.close(true),
    getTargetRect,
  });
  const entering = useEnterAnimation(tooltipRef, !!placement);
  const isEntering = props.isEntering || (!state.shouldSkipAnimation && entering) || false;
  const renderProps = useRenderProps({
    ...props,
    defaultClassName: 'react-aria-Tooltip',
    values: { placement, isEntering, isExiting: props.isExiting ?? false, state },
  });
  const merged = mergeProps(props, overlayProps);
  const { tooltipProps } = useTooltip(merged, state);
  const style = {
    ...overlayProps.style,
    '--trigger-anchor-point': triggerAnchorPoint ? `${triggerAnchorPoint.x}px ${triggerAnchorPoint.y}px` : undefined,
    ...renderProps.style,
  } as CSSProperties;
  return (
    <div
      {...mergeProps(filterDOMProps(merged, { global: true }), renderProps, tooltipProps)}
      ref={refs}
      style={style}
      {...overlayMark}
      data-placement={placement ?? undefined}
      data-entering={isEntering || undefined}
      data-exiting={props.isExiting || undefined}
    >
      <Arrow placement={placement} arrowRef={arrowRef} style={arrowProps.style} />
      {renderProps.children}
    </div>
  );
}

/** The arrow, placed by React Aria's arrow props. Not RAC's `OverlayArrow`, which would also take the props of an
 *  enclosing popover's arrow through context. */
function Arrow({ placement, arrowRef, style }: { placement: string | null; arrowRef: RefObject<HTMLDivElement | null>; style?: CSSProperties }) {
  return (
    <div ref={arrowRef} className={s.arrow} data-placement={placement ?? undefined} style={style}>
      <svg width={8} height={8} viewBox="0 0 8 8" aria-hidden="true">
        <path d="M0 0 L4 4 L8 0" />
      </svg>
    </div>
  );
}

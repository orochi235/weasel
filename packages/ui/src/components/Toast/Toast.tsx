import { useCallback, useLayoutEffect, useRef, useState, type RefCallback } from 'react';
import { useKitSettings } from '@weasel-js/react';
import {
  UNSTABLE_ToastRegion as RACToastRegion,
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  Text,
  type QueuedToast,
} from 'react-aria-components';
import { ReactAriaPortalProvider, useAssignedPortalContainer, useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import { useToastModalHost } from '../../overlays/toastModalHost';
import { useAppearance } from '../appearance';
import { Button, CLOSE_BUTTON_PROPS } from '../Button';
import { defaultToastQueue, racQueueOf, holdRegion, type ToastContent, type ToastQueue } from './queue';
import { holdRefusals } from './refusals';
import s from './Toast.module.css';
import './toastViewTransitions.css';
import type {} from '../../kitSettings';

/** Corner a toast stack anchors to. */
export type ToastPlacement = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

/** Props for {@link ToastRegion}. */
export interface ToastRegionProps extends OverlayPortalProps {
  /** Queue to render. Defaults to the module-level `defaultToastQueue`. */
  queue?: ToastQueue;
  /** Corner for the stack. Default `bottom-right`. */
  placement?: ToastPlacement;
  /** Say why, when a keystroke reaches a command whose `enabled` refuses it: a toast titled with the command's
   *  label, reading its reason. Of several regions telling them, the one mounted last does. Default true. */
  refusals?: boolean;
  className?: string;
}

const placementClass: Record<ToastPlacement, string> = {
  'bottom-right': s.bottomRight,
  'bottom-left': s.bottomLeft,
  'top-right': s.topRight,
  'top-left': s.topLeft,
};

function ToastItem({ toast: t, queue }: { toast: QueuedToast<ToastContent>; queue: ToastQueue }) {
  const { style, ...attrs } = useAppearance({ grade: t.content.grade });
  const { action } = t.content;
  const close = () => racQueueOf(queue).close(t.key);
  return (
    <RACToast
      toast={t}
      className={s.toast}
      {...attrs}
      // Inline style is the one sanctioned exception here, beside the grade's
      // custom property: each toast needs a *unique* view-transition-name (so
      // enter/exit/reflow track per-toast), and a class can't mint unique
      // idents. The prefix keeps the ident valid (RAC keys can start with digits).
      style={{ ...style, viewTransitionName: `wzl-toast-${t.key.replace(/[^a-zA-Z0-9_-]/g, '_')}` }}
    >
      <RACToastContent className={s.content}>
        <Text slot="title" className={s.title}>{t.content.title}</Text>
        {t.content.description !== undefined && (
          <Text slot="description" className={s.description}>{t.content.description}</Text>
        )}
      </RACToastContent>
      {action && (
        <Button className={s.action} size="sm" onClick={action.onPress}><span className={s.actionLabel}>{action.label}</span></Button>
      )}
      <Button {...CLOSE_BUTTON_PROPS} className={s.dismiss} aria-label="Dismiss notification" onClick={close} />
    </RACToast>
  );
}

/**
 * Renders the toast stack for a queue. Mount once, near the app root.
 * From the underlying React Aria region: landmark semantics (keyboard /
 * F6 reachable), screen-reader announcements, and hover pausing the
 * auto-dismiss timers.
 *
 * With no container given, it portals into the nearest themed ancestor, as
 * the other overlays do, so it draws in that root's theme, and sits fixed in a
 * corner of the viewport. Where the browser has the popover API it is shown in
 * the top layer, so an ancestor with a `transform`, `filter`, or `will-change`
 * cannot become its containing block and pull it off that corner. An active modal that would make the toast inert
 * hosts the region while it is open.
 * Given a container, by `portalContainer` or an `OverlayPortalProvider`, the
 * stack renders inside it, absolutely positioned in the container's corner, so
 * the container must be a containing block.
 */
export function ToastRegion(props: ToastRegionProps) {
  const { queue = defaultToastQueue, placement = 'bottom-right', refusals = true, className, portalContainer } = props;
  const assigned = useAssignedPortalContainer(portalContainer);
  const { anchor, body, container, provide, ready } = useOverlayPortal(portalContainer);
  const base = assigned === undefined ? container ?? body : undefined;
  const modalHost = useToastModalHost(base);
  const regionElement = useRef<HTMLDivElement | null>(null);
  const reopen = useCallback(() => setTopLayer(regionElement.current, true), []);
  const seat = useToastPortalSeat(base, modalHost, reopen);
  const settings = useKitSettings();
  const portalDocument = assigned === undefined ? seat?.ownerDocument
    : ready ? (container ?? body)?.ownerDocument : undefined;
  const regionState = useRef({ settings, portalDocument });
  useLayoutEffect(() => { regionState.current = { settings, portalDocument }; });
  useLayoutEffect(() => holdRegion(
    queue, () => regionState.current.settings.get('toast.ttlMs'), () => regionState.current.portalDocument,
  ), [queue]);
  const current = useRef(queue);
  useLayoutEffect(() => { current.current = queue; });
  const teller = useRef<ReturnType<typeof holdRefusals> | null>(null);
  useLayoutEffect(() => {
    const hold = holdRefusals(() => current.current);
    teller.current = hold;
    return hold.release;
  }, []);
  useLayoutEffect(() => { teller.current?.setEnabled(refusals); }, [refusals]);
  const classes = [s.region, placementClass[placement], className];

  const renderToast = (t: QueuedToast<ToastContent>) => <ToastItem toast={t} queue={queue} />;

  const doc = assigned?.ownerDocument;
  const contained = assigned && assigned !== doc?.body && assigned !== doc?.documentElement;
  const topLayer: RefCallback<HTMLDivElement> = useCallback((el) => {
    regionElement.current = el;
    setTopLayer(el, !contained);
  }, [contained]);
  const region = (
    <RACToastRegion
      ref={topLayer}
      queue={racQueueOf(queue)}
      className={[...classes, contained && s.contained].filter(Boolean).join(' ')}
    >
      {({ toast: t }) => renderToast(t)}
    </RACToastRegion>
  );
  return (
    <>
      {anchor}
      {ready && (assigned === undefined
        ? seat && <ReactAriaPortalProvider container={seat}>{region}</ReactAriaPortalProvider>
        : provide(region))}
    </>
  );
}

/** A stable React portal container, since remounting a React Aria toast restarts its dismiss timer. */
function useToastPortalSeat(base: Element | undefined, modal: Element | null, reopen: () => void): HTMLElement | null {
  const doc = base?.ownerDocument;
  const [seat, setSeat] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!doc) return undefined;
    const own = doc.createElement('div');
    own.style.display = 'contents';
    own.setAttribute('data-react-aria-top-layer', 'true');
    setSeat(own);
    return () => { own.remove(); };
  }, [doc]);
  const target = modal ?? base;
  useLayoutEffect(() => {
    if (!seat || !target || seat.ownerDocument !== target.ownerDocument || seat.parentNode === target) return;
    if (seat.isConnected && target.isConnected && typeof target.moveBefore === 'function') target.moveBefore(seat, null);
    else target.appendChild(seat);
    reopen();
  }, [seat, target, reopen]);
  return seat && seat.ownerDocument === doc ? seat : null;
}

function setTopLayer(el: HTMLDivElement | null, on: boolean): void {
  if (!el || typeof el.showPopover !== 'function') return;
  if (!on) {
    el.removeAttribute('popover');
    return;
  }
  el.setAttribute('popover', 'manual');
  if (el.matches(':popover-open')) return;
  try {
    el.showPopover();
  } catch (error) {
    if (!(error instanceof DOMException) && !(error instanceof (el.ownerDocument.defaultView?.DOMException ?? DOMException))) throw error;
    if (error.name !== 'InvalidStateError') throw error;
    el.removeAttribute('popover');
  }
}

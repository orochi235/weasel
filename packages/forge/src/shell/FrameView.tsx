import { breadcrumb } from './breadcrumb';
import './shell.css';
import { useLatest } from '@weasel-js/core';
import { type RenderContext, TrialIdContext, useLabContext } from '@weasel-js/labkit';
import { type Dispatch, type RefObject, type SetStateAction, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FrameSetup } from '../frame/FrameController';
import { useNearViewport } from '@weasel-js/react';
import { IN_VIEW_MARGIN } from './inViewMargin';
import { FRAME_HELLO } from '../protocol/messages';
import type { StoryGlobals } from '../protocol/messages';
import type { IndexEntry } from '../story/types';
import type { AnswerBook } from './answers';
import type { FrameActions } from './frameActions';
import { useCssOverrides } from './cssVars/useCssOverrides';
import { closeLink, type Link, showActionFault, useFrameLink } from './frameLink';
import { type Fault, neverStarted } from './linkStatus';
import { FramePoolContext, HELLO_TIMEOUT_MS, moveFrame } from './framePool';
import { GLOBALS_KEY } from './globals';
import { applyGlobalsTo } from './hostConditions';
import { useKeptFrame } from './keptFrame';
import { scrollOf } from './loupe/frameScroll';
import { type LensFrameCopy, LiveFrameCopies, useCopyConfig } from './loupe/LiveCopies';
import type { FrameReady } from './readyKey';
import { useRouteHold } from './routeSync';
import { TrialFramesContext } from './trialFrames';
import { useTrialGlobals } from './StoryGlobalsContext';

export interface FrameViewProps {
  entry: IndexEntry;
  frameUrl: string;
  answers: AnswerBook;
  onReady: (entry: IndexEntry, ready: FrameReady) => void;
  /** `readyKey` of the ready this view's instrument was built from; null while the instrument is provisional. */
  descriptionKey: string | null;
  ctx: RenderContext<unknown, unknown>;
  /**
   * Makes this view a lens's second copy of the trial's story, in a frame of its own: it takes `id` as its host id,
   * renders under `globals` with `args` laid over the trial's config, scrolls wherever `main` says the trial's frame
   * stands, and stays out of the frame pool, the kept frames, the frame registry and the answer book. It reports no
   * `ready` and swaps no trial.
   */
  copy?: LensFrameCopy;
  /** The workshop's frame setup. A copy's host takes its globals through it, so what it paints behind the copy's
   *  frame is in the copy's mode rather than the lab's. */
  setup?: FrameSetup;
  /** Where the story's action buttons send a press; this view takes the ones its trial makes. */
  actions?: FrameActions;
  /** Bumped when the story's file is loaded again: the view drops its frame and loads a new one. */
  generation?: number;
  /** The globals the framed story declares, from its `ready`: laid over the trial's, as its frame session lays them,
   *  so a copy's host is styled with what the copy renders. */
  storyGlobals?: StoryGlobals;
}

interface FrameMount {
  inView: boolean;
  src: string;
  slotRef: RefObject<HTMLDivElement | null>;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  latest: { readonly current: { src: string; pool: { claim(): HTMLIFrameElement | null } | null; title: string; copy?: FrameViewProps['copy'] } };
  connect: { readonly current: (frame: HTMLIFrameElement) => void };
  link: RefObject<Link | null>;
  handedOn: () => boolean;
  presses: RefObject<string[]>;
  setFault: Dispatch<SetStateAction<Fault | null>>;
  setActionFault: (message: string | null) => void;
  /** Faults the view while it has no link, dropping the presses held for its frame. */
  fail: (message: string) => void;
  setPending: (pending: boolean) => void;
}

/**
 * Puts the view's frame in its slot while it is in view: the one it adopted, a warm one from the pool, or a new one.
 * A trial out of view drops its frame, and with it any WebGL contexts the story held; the config and state live in
 * the trial, so a return brings up a new frame and `init` carries them back.
 */
function mountFrame(m: FrameMount): (() => void) | undefined {
  const { inView, src, slotRef, iframeRef, latest: latestRef, connect: connectRef, link, handedOn, presses, setFault, setActionFault, fail, setPending } = m;
  const slot = slotRef.current;
  if (!inView || !slot) return undefined;
  // Already in the slot, loaded and linked, when it came from the view this one replaced.
  const adopted = iframeRef.current;
  const claimed = adopted || latestRef.current.copy ? null : (latestRef.current.pool?.claim() ?? null);
  const frame = adopted ?? claimed ?? document.createElement('iframe');
  frame.className = 'fg-frame-view';
  frame.title = latestRef.current.title;
  frame.removeAttribute('tabindex');
  frame.toggleAttribute('data-pending', true);
  iframeRef.current = frame;
  // Handshakes start on the document's hello, never on `load`: that fires before the hello, and a port handed
  // over then is one the frame, which keeps only its first, would still take in place of the right one.
  const unheard = adopted || claimed
    ? undefined
    : setTimeout(() => fail(`Frame did not start: ${src}`), HELLO_TIMEOUT_MS);
  const onMessage = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
    if ((event.data as { type?: unknown } | null)?.type !== FRAME_HELLO) return;
    clearTimeout(unheard);
    connectRef.current(frame);
  };
  window.addEventListener('message', onMessage);
  // A new forge document opens its own link with its hello, before this or after; any other leaves nobody on the port.
  const onLoad = () => {
    if (!link.current || (frame.contentDocument && frame.contentDocument === link.current.document)) return;
    closeLink(link);
    fail('The frame left its story');
  };
  frame.addEventListener('load', onLoad);
  if (claimed) {
    moveFrame(slot, claimed);
    connectRef.current(claimed);
  } else if (!adopted) {
    frame.src = src;
    slot.append(frame);
  }
  return () => {
    window.removeEventListener('message', onMessage);
    frame.removeEventListener('load', onLoad);
    clearTimeout(unheard);
    if (handedOn()) return;
    if (link.current && latestRef.current.src === src) presses.current.push(...link.current.presses);
    closeLink(link);
    frame.remove();
    iframeRef.current = null;
    setPending(true);
    setFault(null);
    setActionFault(null);
  };
}

const NO_ARGS: Readonly<Record<string, unknown>> = {};

export function FrameView(props: FrameViewProps) {
  const { entry, frameUrl, answers, descriptionKey, ctx: trialCtx, copy, generation = 0 } = props;
  const globals = useTrialGlobals((trialCtx.config as Record<string, unknown> | null | undefined)?.[GLOBALS_KEY], props.storyGlobals, copy?.globals);
  const { config: laidConfig, setConfig: laidSetConfig } = useCopyConfig(trialCtx.config, trialCtx.setConfig, copy?.args ?? NO_ARGS);
  const ctx = useMemo(
    () => (copy ? { ...trialCtx, config: laidConfig, setConfig: laidSetConfig } : trialCtx),
    [copy, trialCtx, laidConfig, laidSetConfig],
  );
  const trialId = useContext(TrialIdContext);
  const frames = useContext(TrialFramesContext);
  const overrides = useCssOverrides();
  const pool = useContext(FramePoolContext);
  const lab = useLabContext();
  const src = `${frameUrl}#${entry.id}`;
  const title = breadcrumb(entry);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const inView = useNearViewport(hostRef, IN_VIEW_MARGIN);
  // A copy's frame renders the trial's state, seeded already; only the trial's own frame waits for a deep link's knobs.
  const routeHold = useRouteHold(copy ? null : trialId);
  const latestRef = useLatest({ ...props, ctx, globals, overrides, pool, lab, title, routeHold, src });
  const [fault, setFault] = useState<Fault | null>(null);
  const [actionFault, setActionFault] = useState<string | null>(null);
  // A loaded document stays hidden until its story has rendered, so a new trial never shows the blank page. What is
  // held is which frame rendered, not a flag for the view: a reload's or a new src's frame is another one, and pending
  // from its first moment in the slot, in the commit that mounts it too.
  const [renderedFrame, setRenderedFrame] = useState<HTMLIFrameElement | null>(null);
  const setPending = useCallback((pending: boolean) => setRenderedFrame(pending ? null : iframeRef.current), []);
  const pending = renderedFrame === null;

  // Presses of the story's action buttons made before its frame can take them: held, as the document path never drops
  // one, and sent once the frame has its `init`.
  const presses = useRef<string[]>([]);
  useEffect(() => () => void presses.current.splice(0), [src]);
  const fail = useCallback((message: string) => {
    setFault({ phase: null, message });
    setActionFault(null);
    presses.current.length = 0;
  }, []);

  const { connect, adopt, link } = useFrameLink({
    latest: latestRef,
    src,
    trialId: copy ? null : trialId,
    frames: copy ? null : frames,
    host: hostRef,
    setFault,
    setActionFault,
    setPending,
    copy: copy !== undefined,
    presses,
    config: ctx.config,
    state: ctx.state,
    globals,
    overrides,
    descriptionKey,
    routeHold,
  });

  const connectRef = useLatest(connect);

  const handedOn = useKeptFrame<Link>({
    // A frame loaded before its story was loaded again is not one to hand on.
    key: trialId && !copy ? `${trialId} ${src} ${generation}` : null,
    owner: frames,
    slot: slotRef,
    frame: iframeRef,
    link,
    onAdopt: adopt,
    onDrop: () => closeLink(link),
  });

  useEffect(
    () => mountFrame({ inView, src, slotRef, iframeRef, latest: latestRef, connect: connectRef, link, handedOn, presses, setFault, setActionFault, fail, setPending }),
    [inView, src, connectRef, latestRef, handedOn, presses, link, generation, setPending, fail],
  );

  useEffect(() => {
    const frame = iframeRef.current;
    frame?.toggleAttribute('data-pending', frame !== renderedFrame && !fault);
  }, [renderedFrame, fault, inView, src, generation]);

  useEffect(() => {
    if (iframeRef.current) iframeRef.current.title = title;
  }, [title]);

  useEffect(
    () => (copy ? undefined : answers.hold(ctx.config, trialId ?? undefined)),
    [answers, ctx.config, copy, trialId],
  );

  useFrameActions(copy ? undefined : props.actions, trialCtx.setConfig, link, fault, presses);
  useCopyFrame({ copy, setup: props.setup, globals, host: hostRef, frame: iframeRef, pending, link });

  return (
    <div ref={hostRef} className="fg-frame-host" data-fg-host={copy?.id ?? trialId ?? undefined} data-fg-copy={copy ? '' : undefined}>
      {/* The frame is placed here by hand: a pooled one arrives already loaded, and React would reload it. */}
      <div ref={slotRef} className="fg-frame-slot" />
      <FrameNotices fault={fault} actionFault={actionFault} dismiss={() => link.current && showActionFault(link.current, null)} />
      {copy ? null : (
        <LiveFrameCopies trialId={trialId} trialConfig={trialCtx.config} storyGlobals={props.storyGlobals}>
          {(lensCopy) => <FrameView {...props} copy={lensCopy} />}
        </LiveFrameCopies>
      )}
    </div>
  );
}

function FrameNotices({ fault, actionFault, dismiss }: { fault: Fault | null; actionFault: string | null; dismiss: () => void }) {
  return (
    <>
      {fault ? (
        <div className="fg-fault" role="alert">
          {fault.phase ? <span className="fg-fault__phase">{fault.phase}</span> : null}
          <p className="fg-fault__message">{fault.message}</p>
        </div>
      ) : null}
      {actionFault !== null ? (
        <div className="fg-action-fault">
          <p className="fg-action-fault__message" role="alert">{actionFault}</p>
          <button type="button" onClick={dismiss}>Dismiss</button>
        </div>
      ) : null}
    </>
  );
}

/**
 * Attaches the story's action buttons to trial `setConfig`: a press goes to the frame once it has its `init`, and is
 * held in `presses` until then, or dropped where a fault stands in place of a story that never rendered.
 */
function useFrameActions(
  actions: FrameViewProps['actions'],
  setConfig: FrameViewProps['ctx']['setConfig'],
  link: { readonly current: Link | null },
  fault: Fault | null,
  presses: RefObject<string[]>,
): void {
  const latestFault = useLatest(fault);
  useEffect(
    () =>
      actions?.attach(setConfig, (path) => {
        const current = link.current;
        if (current?.actionFault != null) showActionFault(current, null);
        if (current ? neverStarted(current.status) : latestFault.current) return;
        if (current?.sent) current.channel.send({ type: 'action', path });
        else (current?.presses ?? presses.current).push(path);
      }),
    [actions, setConfig, link, latestFault, presses],
  );
}

interface CopyFrameOptions {
  copy: FrameViewProps['copy'];
  setup: FrameViewProps['setup'];
  globals: StoryGlobals;
  host: { readonly current: HTMLDivElement | null };
  frame: { readonly current: HTMLIFrameElement | null };
  pending: boolean;
  link: { readonly current: Link | null };
}

/** What a lens copy's frame keeps in step with: its globals on the host, the lens's scale, and the trial's scroll. */
function useCopyFrame({ copy, setup, globals, host, frame, pending, link }: CopyFrameOptions): void {
  const copyId = copy?.id;
  useLayoutEffect(
    () => (copyId && setup && host.current ? applyGlobalsTo(host.current, copyId, globals, setup) : undefined),
    [copyId, globals, setup, host],
  );

  // No observer in the frame sees the lens's transform, which is outside its document, so a canvas there measures the
  // scale it is shown at again only on a resize.
  const fx = copy?.factor.x;
  const fy = copy?.factor.y;
  useEffect(() => {
    if (fx !== undefined) frame.current?.contentWindow?.dispatchEvent(new Event('resize'));
  }, [fx, fy, frame]);

  // Applied once the copy has rendered, when its document is tall enough to stand where the trial's does.
  const main = copy?.main;
  useEffect(() => {
    if (!main || pending) return undefined;
    const follow = () => link.current?.channel.send({ type: 'scroll', ...scrollOf(main) });
    follow();
    main.addEventListener('scroll', follow, { passive: true });
    return () => main.removeEventListener('scroll', follow);
  }, [main, pending, link]);
}

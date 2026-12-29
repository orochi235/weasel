import type { LabContextValue, RenderContext } from '@weasel-js/labkit';
import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useRef } from 'react';
import { type Channel, type Mismatch, openChannel } from '../protocol/channel';
import {
  type FromFrame,
  type StoryGlobals,
  PORT_HANDOFF,
  type PortHandoff,
  PROTOCOL_VERSION,
  stableStringify,
  type ToFrame,
} from '../protocol/messages';
import type { IndexEntry } from '../story/types';
import type { AnswerBook } from './answers';
import { changedOverrides } from './cssVars/changedOverrides';
import type { CssOverrides } from './cssVars/overrides';
import { storyConfig, writeStoryConfig } from './globals';
import { forgetFrameScroll, reportFrameScroll } from './loupe/frameScroll';
import { type Fault, hasRendered, type LinkStatus, neverStarted, storyFault } from './linkStatus';
import { type FrameReady, readyKey } from './readyKey';
import type { A11yOutcome, TrialFrames } from './trialFrames';
import { swapInPlace } from './useRoute';

const START_TIMEOUT_MS = 10_000;
/** Distinguishes one frame request from the next; only ever compared, never read. */
let requests = 0;

/** One handshake with one frame document; a reload replaces it. */
export interface Link {
  channel: Channel<FromFrame, ToFrame>;
  /** The frame's document this handshake is with. */
  document: Document | null;
  /** Takes each message to the view that holds the frame now. */
  deliver: (msg: FromFrame) => void;
  timer: ReturnType<typeof setTimeout>;
  /** The key of a `ready` whose `init` waits for an instrument built from it. */
  awaiting: string | null;
  /** What the frame holds, from `init` on — the story's config without the trial's pins; null until then. */
  sent: { config: unknown; state: unknown; globals: StoryGlobals } | null;
  /** The CSS variable overrides the frame holds, from its `ready` on; null until then. */
  overrides: CssOverrides | null;
  /** `init` and `inputs` messages sent; a state write's and a render fault's `seq` count the same messages. */
  inputs: number;
  /** Takes this link's channel out of the trial's frame registry. */
  disconnect: () => void;
  /** Audits waiting on an answer carrying the same id. */
  pending: Map<string, (outcome: A11yOutcome) => void>;
  closed: boolean;
  presses: string[];
  status: LinkStatus;
  setFault: FrameLinkOptions['setFault'];
  actionFault: string | null;
  showActionFault: FrameLinkOptions['setActionFault'];
  /** Audits held until the first render. */
  queued: (() => void)[];
}

export function showActionFault(link: Link, message: string | null): void {
  link.actionFault = message;
  link.showActionFault(message);
}

function setStatus(
  { trialId, frames, copy }: Pick<LinkDeps, 'trialId' | 'frames' | 'copy'>,
  current: Link,
  status: LinkStatus,
): void {
  const previousFailure = storyFault(current.status);
  current.status = status;
  current.setFault(status.kind === 'faulted' ? status.fault : null);
  const failure = storyFault(status);
  if (failure) {
    const outcome: A11yOutcome = { ok: false, message: failure.message };
    current.queued.length = 0;
    // A press held for a story that faulted before rendering has no story to reach.
    if (neverStarted(status)) current.presses.length = 0;
    if (trialId && !copy) frames?.reportA11y(trialId, outcome);
    for (const settle of current.pending.values()) settle(outcome);
    current.pending.clear();
  } else if (previousFailure && trialId && !copy) {
    frames?.reportA11y(trialId, null);
  }
}

const FRAME_GONE = { ok: false, message: 'The frame went away' } as const;

export function closeLink(link: RefObject<Link | null>): void {
  if (!link.current) return;
  link.current.closed = true;
  clearTimeout(link.current.timer);
  link.current.queued.length = 0;
  for (const settle of link.current.pending.values()) settle(FRAME_GONE);
  link.current.pending.clear();
  link.current.disconnect();
  link.current.channel.close();
  link.current = null;
}

export function mismatchMessage(mismatch: Mismatch): string {
  return mismatch.reason === 'version'
    ? `Frame speaks protocol ${String(mismatch.version)}; this workshop speaks ${PROTOCOL_VERSION}`
    : 'Frame sent a message that is not a forge envelope';
}

/** Sends the frame, in one message, whichever of the trial's config, state and globals in `next` differ from what it
 *  holds; true when any did. */
function sendInputs(current: Link, sent: NonNullable<Link['sent']>, next: NonNullable<Link['sent']>): boolean {
  const changed: Extract<ToFrame, { type: 'inputs' }> = { type: 'inputs' };
  const { state, globals } = next;
  const config = storyConfig(next.config, sent.config);
  if (config !== sent.config) {
    sent.config = config;
    changed.config = config;
  }
  if (state !== sent.state) {
    sent.state = state;
    changed.state = state;
  }
  if (globals !== sent.globals && stableStringify(globals) !== stableStringify(sent.globals)) {
    sent.globals = globals;
    changed.globals = globals;
  }
  if (Object.keys(changed).length === 1) return false;
  current.channel.send(changed);
  current.inputs += 1;
  return true;
}

/** Sends the frame each override in `next` that differs from what it holds. A frame not `ready` yet takes them all then. */
function sendOverrides(current: Link, next: CssOverrides): void {
  if (current.overrides === null) return;
  for (const [name, value] of changedOverrides(current.overrides, next)) current.channel.send({ type: 'vars.set', name, value });
  current.overrides = next;
}

/** What a link reads of its view as each message arrives: always the view's last commit. */
export interface FrameLinkLatest {
  entry: IndexEntry;
  ctx: RenderContext<unknown, unknown>;
  answers: AnswerBook;
  onReady: (entry: IndexEntry, ready: FrameReady) => void;
  descriptionKey: string | null;
  globals: StoryGlobals;
  overrides: CssOverrides;
  lab: LabContextValue;
  /** Whether `init` waits for the route's knobs: the frame seeds the story's state from the config `init` carries. */
  routeHold: boolean;
}

export interface FrameLinkOptions {
  latest: { readonly current: FrameLinkLatest };
  /** The frame's address, named in a fault when it never starts. */
  src: string;
  /** The trial whose frame registry entry, reports and swaps this link speaks for; null for none. */
  trialId: string | null;
  frames: TrialFrames | null;
  /** The view's host, which stands in for its frame's scroller in this document. */
  host: RefObject<HTMLElement | null>;
  setFault: Dispatch<SetStateAction<Fault | null>>;
  setPending: (pending: boolean) => void;
  setActionFault: (message: string | null) => void;
  /** A lens's copy of the trial's frame: it sends `init` on the first `ready`, and neither reports it nor records answers. */
  copy: boolean;
  /** Action presses made while no frame had been sent `init`, in order: sent right after the next `init`, and dropped
   *  when the story faults before it renders. */
  presses: RefObject<string[]>;
  /** The inputs sent to the frame whenever one changes. */
  config: unknown;
  state: unknown;
  globals: StoryGlobals;
  overrides: CssOverrides;
  descriptionKey: string | null;
  /** Whether `init` waits for the route's knobs, as {@link FrameLinkLatest}'s says; its end sends a held `init`. */
  routeHold: boolean;
}

/** What `receive` and `openLink` read of the view: the hook's options at its last render, and its `init`. */
interface LinkDeps
  extends Pick<FrameLinkOptions, 'latest' | 'src' | 'trialId' | 'frames' | 'host' | 'setFault' | 'setActionFault' | 'setPending' | 'copy' | 'presses'> {
  init: (current: Link) => void;
}

/** One message from the frame, taken as the view's last commit would. */
function receive(deps: LinkDeps, current: Link, msg: FromFrame): void {
  const { latest: latestRef, trialId, frames, host, setPending, init, copy } = deps;
  const { ctx: live, answers, onReady } = latestRef.current;
  switch (msg.type) {
    case 'ready': {
      clearTimeout(current.timer);
      setStatus(deps, current, { kind: 'ready' });
      current.overrides ??= {};
      sendOverrides(current, latestRef.current.overrides);
      // A copy renders a story its trial's instrument already describes.
      if (copy) {
        init(current);
        break;
      }
      const key = readyKey(msg);
      current.awaiting = key;
      onReady(latestRef.current.entry, msg);
      if (current.awaiting === key && key === latestRef.current.descriptionKey && !latestRef.current.routeHold) init(current);
      break;
    }
    case 'rendered': {
      setPending(false);
      const { status } = current;
      if (status.kind === 'faulted') {
        // The initial paint can be announced even when React drew the error boundary.
        current.status = { ...status, paintedWhileFaulted: true };
        break;
      }
      setStatus(deps, current, { kind: 'rendered' });
      for (const ask of current.queued.splice(0)) ask();
      break;
    }
    case 'setConfig':
      // The pins and forge's other keys belong to the trial; a story cannot see them, so it cannot set them either.
      writeStoryConfig(live.config, live.setConfig, msg.path, msg.value);
      break;
    case 'setState':
      // The trial's own frame seeds it; a copy's seed is of the compared args.
      if (copy && msg.seed) break;
      // Written before the frame took the newest input, it may be gone there, so the input effect sends the trial's back.
      if (current.sent && msg.seq === current.inputs) current.sent.state = msg.state;
      live.setState(msg.state);
      break;
    case 'answers':
      if (!copy) answers.record(msg.answers, trialId ?? undefined);
      break;
    case 'vars':
      if (trialId) frames?.report(trialId, msg.vars);
      break;
    case 'a11y': {
      const settle = current.pending.get(msg.id);
      // An audit already settled, as by a fault since it was asked, has its outcome.
      if (!settle) break;
      current.pending.delete(msg.id);
      const outcome: A11yOutcome = msg.ok ? { ok: true, report: msg.report } : { ok: false, message: msg.message };
      if (trialId) frames?.reportA11y(trialId, outcome);
      settle(outcome);
      break;
    }
    case 'scroll':
      // A copy follows its trial's scroll; where it stands itself is nothing anyone reads.
      if (!copy && host.current) reportFrameScroll(host.current, msg);
      break;
    case 'open': {
      const { lab: liveLab } = latestRef.current;
      if (!trialId || !liveLab.instruments.some((instrument) => instrument.name === msg.id)) break;
      swapInPlace(liveLab, trialId, msg.id);
      break;
    }
    case 'fault':
      if (msg.action !== undefined) {
        showActionFault(current, msg.message);
        break;
      }
      // A newer input is already on its way to the frame, which faults again if it still throws.
      if (msg.phase === 'render' && msg.seq !== undefined && msg.seq < current.inputs) break;
      clearTimeout(current.timer);
      setStatus(deps, current, {
        kind: 'faulted',
        fault: { phase: msg.phase, message: msg.message },
        rendered: hasRendered(current.status),
      });
      break;
  }
}

/** Hands `frame` a fresh port, closing the link before it, and holds the new link in `link`. */
function openLink(deps: LinkDeps, link: RefObject<Link | null>, frame: HTMLIFrameElement): void {
  const { latest: latestRef, src, trialId, frames, setFault, setActionFault, setPending } = deps;
  const presses = [...(link.current?.presses ?? []), ...deps.presses.current.splice(0)];
  closeLink(link);
  setPending(true);
  setActionFault(null);
  const target = frame.contentWindow;
  if (!target) return;
  const { port1, port2 } = new MessageChannel();
  const timer = setTimeout(() => {
    const message = `Frame did not start: ${src}`;
    setStatus(deps, current, { kind: 'faulted', fault: { phase: null, message }, rendered: false });
  }, START_TIMEOUT_MS);
  const channel = openChannel<FromFrame, ToFrame>(port1, {
    onMismatch: (mismatch) => {
      clearTimeout(timer);
      const message = mismatchMessage(mismatch);
      const fault: Fault = { phase: 'protocol', message };
      setStatus(deps, current, { kind: 'faulted', fault, rendered: hasRendered(current.status) });
    },
  });
  const waiting = new Map<string, (outcome: A11yOutcome) => void>();
  // Held until the frame says it rendered: before that there is no story to judge.
  const audit = (): Promise<A11yOutcome> =>
    new Promise((resolve) => {
      if (current.closed) {
        resolve(FRAME_GONE);
        return;
      }
      const failure = storyFault(current.status);
      if (failure) {
        resolve({ ok: false, message: failure.message });
        return;
      }
      requests += 1;
      const id = `a11y-${requests}`;
      waiting.set(id, resolve);
      const ask = () => channel.send({ type: 'a11y.run', id });
      if (hasRendered(current.status)) ask();
      else current.queued.push(ask);
    });
  const unregister = frames && trialId ? frames.connect(trialId, { send: channel.send, audit }) : () => {};
  const disconnect = (): void => {
    unregister();
    if (!deps.copy) forgetFrameScroll(frame);
  };
  const current: Link = {
    channel,
    document: frame.contentDocument,
    deliver: (msg) => receive(deps, current, msg),
    timer,
    awaiting: null,
    sent: null,
    overrides: null,
    inputs: 0,
    disconnect,
    pending: waiting,
    closed: false,
    presses,
    status: { kind: 'starting' },
    setFault,
    actionFault: null,
    showActionFault: setActionFault,
    queued: [],
  };
  link.current = current;
  channel.on((msg) => current.deliver(msg));
  target.postMessage({ type: PORT_HANDOFF, id: latestRef.current.entry.id } satisfies PortHandoff, location.origin, [
    port2,
  ]);
}

/** Sends the frame the action presses held for its `init`, in order, and forgets them. */
function sendPresses(current: Link): void {
  for (const path of current.presses.splice(0)) current.channel.send({ type: 'action', path });
}

/**
 * The view's handshake with its frame: `connect` hands a loaded frame a port, `link` holds what came of it, and
 * `adopt` takes over the link of a frame handed on from the view before this one.
 */
export function useFrameLink(opts: FrameLinkOptions): {
  connect(frame: HTMLIFrameElement): void;
  adopt(adopted: Link): void;
  link: RefObject<Link | null>;
} {
  const { latest: latestRef, src, trialId, frames, host, setFault, setActionFault, setPending, copy, presses, config, state, globals, overrides, descriptionKey, routeHold } = opts;
  const link = useRef<Link | null>(null);

  const init = useCallback((current: Link): void => {
    const { ctx: live, globals: liveGlobals } = latestRef.current;
    current.awaiting = null;
    current.sent = { config: storyConfig(live.config), state: live.state, globals: liveGlobals };
    current.inputs += 1;
    current.channel.send({ type: 'init', ...current.sent });
    sendPresses(current);
  }, [latestRef]);

  const deps: LinkDeps = { latest: latestRef, src, trialId, frames, host, setFault, setActionFault, setPending, copy, presses, init };
  const connect = (frame: HTMLIFrameElement): void => openLink(deps, link, frame);

  const adopt = (adopted: Link): void => {
    adopted.presses.push(...presses.current.splice(0));
    if (adopted.sent) sendPresses(adopted);
    adopted.deliver = (msg) => receive(deps, adopted, msg);
    adopted.setFault = setFault;
    adopted.showActionFault = setActionFault;
    setActionFault(adopted.actionFault);
    setFault(adopted.status.kind === 'faulted' ? adopted.status.fault : null);
    const paintedWhileFaulted = adopted.status.kind === 'faulted' && adopted.status.paintedWhileFaulted;
    setPending(!hasRendered(adopted.status) && !paintedWhileFaulted);
  };

  useEffect(() => {
    if (link.current) sendOverrides(link.current, overrides);
  }, [overrides]);

  useEffect(() => {
    const current = link.current;
    if (!current) return;
    if (current.awaiting !== null) {
      if (current.awaiting === descriptionKey && !routeHold) init(current);
      return;
    }
    // The frame retries its render on new input and faults again if it still throws.
    if (current.sent && sendInputs(current, current.sent, { config, state, globals })) {
      showActionFault(current, null);
      const { status } = current;
      if (status.kind === 'faulted' && status.fault.phase === 'render') {
        const painted = status.rendered || status.paintedWhileFaulted;
        setStatus({ trialId, frames, copy }, current, { kind: painted ? 'rendered' : 'ready' });
      }
    }
  }, [config, state, globals, descriptionKey, routeHold, init, trialId, frames, copy]);

  return { connect, adopt, link };
}

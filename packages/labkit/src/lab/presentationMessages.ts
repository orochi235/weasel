import { type ClockRegistry, seekInPass } from '@weasel-js/clock';
import { isFiniteNumber } from '@weasel-js/registry';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { transportControl } from '../clock/transportControl';
import { transportHoldOf } from '../clock/transportHold';
import type { TrialClockHandle } from '../clock/trialClock';

/**
 * What a host page posts to a presented lab's window to work its clock:
 * `iframe.contentWindow.postMessage({ type: 'labkit:play' }, origin)` for a
 * lab in a frame, `window.postMessage` for one in the page itself. `lab`
 * addresses the one lab of that name; without it, every lab in the window
 * answers.
 */
export type PresentationCommand =
  /** As the play button: an ended run starts over. */
  | { type: 'labkit:play'; lab?: string }
  | { type: 'labkit:pause'; lab?: string }
  /** Move to shown `time` ms (the clock's `origin` plus the time within the pass), on a clock that is `seekable`. */
  | { type: 'labkit:seek'; time: number; lab?: string }
  /** Ask for a `labkit:state`. */
  | { type: 'labkit:query'; lab?: string };

/** What a presented lab posts to the window around it — its own, when it is
 *  in no frame — as it starts presenting, on every play, pause, seek, speed,
 *  loop and end, and when asked. Never per frame. A `labkit:query` is answered
 *  to the window that sent it, and once the lab's own window has sent a command
 *  it takes, every later state goes to that window too. */
export interface PresentationState {
  type: 'labkit:state';
  /** The lab's `messages.name`, when it has one. */
  lab?: string;
  /** Whether the presented trial has a clock. Without one the rest are at rest. */
  clock: boolean;
  playing: boolean;
  ended: boolean;
  /** Shown time, ms: the clock's `origin` plus the time into the current pass (for a run with no end,
   *  the time played). The time `labkit:seek` takes. */
  time: number;
  /** ms per pass; `null` for a run with no end. */
  duration: number | null;
  /** The speed it plays at, or will once played; negative backward. */
  rate: number;
  /** Whether `labkit:seek` moves it. */
  seekable: boolean;
}

/** How a presented lab answers its host page's messages. */
export interface PresentationMessageOptions {
  /** Names this lab, for a page that holds several: a message whose `lab` is
   *  another name is ignored, and every `labkit:state` carries this one. */
  name?: string;
  /** The origins a message is taken from, and the only ones a `labkit:state` is posted to: `'*'` for any, `'/'` for
   *  the lab's own, or a URL, of which only the origin counts. Default: any; empty, none. */
  origins?: readonly string[];
}

const TYPES = new Set(['labkit:play', 'labkit:pause', 'labkit:seek', 'labkit:query']);

/** `data` as a command for the lab named `name`, or `null` when it is not one. */
export function presentationCommand(
  data: unknown,
  name: string | undefined,
): PresentationCommand | null {
  if (typeof data !== 'object' || data === null) return null;
  const { type, lab, time } = data as Record<string, unknown>;
  if (typeof type !== 'string' || !TYPES.has(type)) return null;
  if (lab !== undefined && lab !== name) return null;
  if (type === 'labkit:seek' && !isFiniteNumber(time)) return null;
  return data as PresentationCommand;
}

/** Where the clock behind `handle` stands, as a host page is told. */
export function presentationState(
  handle: TrialClockHandle | null,
  name: string | undefined,
): PresentationState {
  const named = name === undefined ? {} : { lab: name };
  if (!handle)
    return {
      type: 'labkit:state',
      ...named,
      clock: false,
      playing: false,
      ended: false,
      time: 0,
      duration: null,
      rate: 0,
      seekable: false,
    };
  const { clock } = handle;
  const hold = transportHoldOf(clock);
  const control = transportControl(clock, hold.get(), hold.set);
  return {
    type: 'labkit:state',
    ...named,
    clock: true,
    playing: control.playing,
    ended: clock.ended,
    time: control.playhead,
    duration: Number.isFinite(clock.duration) ? clock.duration : null,
    rate: control.backward ? -control.speed : control.speed,
    seekable: clock.seekable,
  };
}

/** `origins` as a message's `origin` reads them: each URL cut to its origin, and any of them `'*'` makes
 *  them all `['*']`. `'/'`, the lab's own origin, stays as `postMessage` takes it. Throws on one that is not
 *  `'*'`, `'/'` or a URL with an origin. */
function presentationOrigins(origins: readonly string[] | undefined): string[] {
  if (origins === undefined || origins.includes('*')) return ['*'];
  const cut = origins.map((o) => {
    if (o === '/') return o;
    let origin = 'null';
    try {
      origin = new URL(o).origin;
    } catch {}
    if (origin === 'null')
      throw new Error(`[labkit] messages.origins: "${o}" is not '*', '/' or an http(s) URL`);
    return origin;
  });
  return [...new Set(cut)];
}

/** Works `command` on the clock behind `handle`. A seek on a clock that cannot seek is refused, and leaves the clock
 *  untouched, so a transport's automatic replay still runs. */
function run(command: PresentationCommand, handle: TrialClockHandle): void {
  const { clock } = handle;
  if (command.type === 'labkit:seek' && !clock.seekable) return;
  const hold = transportHoldOf(clock);
  hold.touch();
  if (command.type === 'labkit:seek') {
    seekInPass(clock, command.time);
    return;
  }
  const control = transportControl(clock, hold.get(), hold.set, hold.touch, handle.restart);
  if (command.type === 'labkit:play') control.play();
  else if (command.type === 'labkit:pause') control.pause();
}

/**
 * While `active`, work trial `trialId`'s clock from the messages the host page
 * posts to `view`, and post that clock's state to the window around `view`.
 * A trial whose instrument declares a clock (`clocked`) is neither listened to
 * nor announced until that clock is registered, so the first state a host
 * reads is true and a command it sends on reading it reaches the clock.
 */
export function usePresentationMessages(
  active: boolean,
  view: Window | null,
  clocks: ClockRegistry,
  trialId: string | null,
  clocked: boolean,
  { name, origins }: PresentationMessageOptions,
): void {
  const handle = useSyncExternalStore(
    clocks.subscribe,
    () => (trialId === null ? null : clocks.get(trialId)),
    // No clock registers on a server: registration happens in effects.
    () => null,
  );
  const allowed = JSON.stringify(presentationOrigins(origins));
  // The lab's own window, once it has sent a command the lab took: it hears every state from then on.
  const ownHeard = useRef<Window | null>(null);
  useEffect(() => {
    const given = JSON.parse(allowed) as string[];
    if (!active || !view || (clocked && !handle) || given.length === 0) return;
    // `'/'` names the lab's own origin, so beside that origin spelled out it would post every state twice. An opaque
    // origin cannot be spelled out, and stays `'/'`.
    const own = view.location.origin;
    const targets = [...new Set(given.map((t) => (t === '/' && own !== 'null' ? own : t)))];
    const host = view.parent;
    const postTo = (to: Window): void => {
      const state = presentationState(handle, name);
      for (const target of targets) to.postMessage(state, target);
    };
    const post = (): void => {
      postTo(host);
      if (ownHeard.current === view && view !== host) postTo(view);
    };
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== host && event.source !== view) return;
      if (
        !targets.some(
          (t) => t === '*' || t === event.origin || (t === '/' && event.origin === view.origin),
        )
      )
        return;
      const command = presentationCommand(event.data, name);
      if (!command) return;
      const fromOwn = event.source === view && view !== host;
      if (fromOwn) ownHeard.current = view;
      if (command.type === 'labkit:query') postTo(fromOwn ? view : host);
      else if (handle) run(command, handle);
    };
    view.addEventListener('message', onMessage);
    const offClock = handle?.clock.subscribe(post);
    const offHold = handle ? transportHoldOf(handle.clock).subscribe(post) : undefined;
    post();
    return () => {
      view.removeEventListener('message', onMessage);
      offClock?.();
      offHold?.();
    };
  }, [active, view, handle, clocked, name, allowed]);
}

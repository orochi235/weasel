import type { LabContextValue } from '@weasel-js/labkit';
import { useLatest, useWindowEvent } from '@weasel-js/react';
import { after, createEmitter } from '@weasel-js/registry';
import { useEffect, useState } from 'react';
import { formatRoute, parseRoute } from '../route/url';

/** What forge keeps on a history entry: its place in the session, and whether reaching it swapped a trial's story in place. */
export interface RouteEntry {
  step: number;
  inPlace: boolean;
  /** How many entries from the session's first up to this one, itself included, swapped a trial's story in place. */
  swaps?: number;
  /** Set until the knobs first sync: the entry was written for a trial already showing the story, whose config stands. */
  fromTrial?: boolean;
  /** The trial the entry's story was in when the entry was written or last reached, so a history step that crosses an
   *  in-place swap swaps that trial back rather than whichever shows the story first. */
  trial?: string;
}

/** How long a burst of param writes waits after its last change before it reaches the URL: labkit's `useHashLink`'s. */
const PARAM_WRITE_DELAY_MS = 250;

/**
 * Writes `hash` to the address with the history API, resolved against the page's own address rather than a `<base>`
 * element. A refused write (Safari throws past its rate limit) leaves the address as it was: never a throw out of an
 * effect.
 */
function writeHistory(push: boolean, state: unknown, hash: string): void {
  const url = new URL(location.href);
  url.hash = hash;
  try {
    if (push) history.pushState(state, '', url.href);
    else history.replaceState(state, '', url.href);
  } catch {
    // The browser refused the write; the address keeps what it had.
  }
}

/** Params written but not yet in the URL: the hash they were made over, the hash they make, and the wait's cancel. */
interface WaitingParams {
  over: string;
  next: string;
  stop: () => void;
}

let waiting: WaitingParams | null = null;

/** The hash the URL holds, or will once the waiting params are written. */
function shownHash(): string {
  return waiting && waiting.over === location.hash ? waiting.next : location.hash;
}

function endWait(): WaitingParams | null {
  const wait = waiting;
  if (!wait) return null;
  wait.stop();
  waiting = null;
  window.removeEventListener('hashchange', dropRouteParams);
  window.removeEventListener('popstate', dropRouteParams);
  window.removeEventListener('pagehide', flushRouteParams);
  return wait;
}

/** Drops the waiting params, as a hash someone else wrote wins. */
function dropRouteParams(): void {
  endWait();
}

/** Writes the waiting params now, if the URL still holds the hash they were made over. */
export function flushRouteParams(): void {
  const wait = endWait();
  if (wait && location.hash === wait.over) writeHistory(false, history.state, wait.next);
}

/** The story id `#/<id>` names, or null. */
export function readRoute(): string | null {
  return parseRoute(location.hash).story;
}

/** Every param after the story id: its knobs, and the workshop's reserved params, those still waiting to be written included. */
export function readRouteParams(): Record<string, string> {
  return { ...parseRoute(shownHash()).params };
}

/**
 * Rewrites the current story's params in place, with no new history entry: `update` is handed every param and
 * returns the ones to keep. The one way anything writes a param, so knobs and reserved params do not overwrite
 * each other. A no-op when no story is named. A burst of writes reaches the URL once, after it settles, so a drag
 * is one write; until then reads see what was written.
 */
export function replaceRouteParams(update: (params: Record<string, string>) => Record<string, string>): void {
  const shown = shownHash();
  const { story, params } = parseRoute(shown);
  if (story === null) return;
  const next = formatRoute({ story, params: update({ ...params }) });
  if (next === shown) return;
  if (next === location.hash) {
    endWait();
    return;
  }
  const over = location.hash;
  const wait = waiting && waiting.over === over ? waiting : null;
  if (!wait) endWait();
  wait?.stop();
  waiting = { over, next, stop: after(PARAM_WRITE_DELAY_MS, flushRouteParams) };
  if (!wait) {
    window.addEventListener('hashchange', dropRouteParams);
    window.addEventListener('popstate', dropRouteParams);
    window.addEventListener('pagehide', flushRouteParams);
  }
}

/** The step and swap count of the last forge entry seen, so an entry forge did not write is numbered after it. */
let lastSeen: Pick<RouteEntry, 'step' | 'swaps'> | null = null;

/**
 * The current history entry's forge state. An entry forge did not write, such as a typed URL or a plain link, is
 * stamped as it is first read: one step after the last entry seen, and every swap recorded at its step or later
 * dropped, since the browser dropped those entries to make it.
 */
export function readRouteEntry(): RouteEntry {
  const state = history.state as { forgeRoute?: unknown } | null;
  const entry = state?.forgeRoute as RouteEntry | undefined;
  if (typeof entry?.step === 'number') {
    lastSeen = { step: entry.step, ...(entry.swaps === undefined ? {} : { swaps: entry.swaps }) };
    return entry;
  }
  const swaps = lastSeen ? lastSeen.swaps : 0;
  const arrived: RouteEntry = { step: lastSeen ? lastSeen.step + 1 : 0, inPlace: false, ...(swaps === undefined ? {} : { swaps }) };
  dropStepsFrom(arrived.step);
  dropUnheldSlots();
  stamp(arrived, location.hash);
  return arrived;
}

/**
 * Whether moving between two entries crosses an in-place swap: whether their swap counts differ, or for an entry
 * written without one, back off one, or forward onto one.
 */
export function crossesInPlace(from: RouteEntry | null, to: RouteEntry | null): boolean {
  if (!from || !to || from.step === to.step) return false;
  if (from.swaps !== undefined && to.swaps !== undefined) return from.swaps !== to.swaps;
  return to.step < from.step ? from.inPlace : to.inPlace;
}

const rewrites = createEmitter();

/** Calls `handler` each time `setRoute` names the story the URL already names, which fires no `hashchange`. */
export function useRouteRewrite(handler: () => void): void {
  const latest = useLatest(handler);
  useEffect(() => {
    return rewrites.subscribe(() => latest.current());
  }, [latest]);
}

function announceRewrite(): void {
  rewrites.emit();
}

function stamp(entry: RouteEntry, hash: string): void {
  writeHistory(false, { ...(history.state ?? {}), forgeRoute: entry }, hash);
  lastSeen = { step: entry.step, ...(entry.swaps === undefined ? {} : { swaps: entry.swaps }) };
}

/**
 * Names story `id` in the URL; `inPlace` says it replaced the previous story in its trial. A different story starts
 * with no params, so one story's knobs never reach the next; `fromTrial` says a trial already shows it, and that
 * trial's knobs are written to the URL where they would otherwise be read from it. Naming the current story again
 * keeps the params it has, unless `inPlace`: a trial swapped to it starts afresh, so its own entry does too. Either
 * way no hash changes, so `useRouteRewrite` hears of it instead.
 */
export function setRoute(id: string, options: { inPlace?: boolean; fromTrial?: boolean; trial?: string; swap?: InPlaceSwap } = {}): void {
  // The entry being left keeps the params written for it.
  flushRouteParams();
  const same = readRoute() === id;
  const trial = options.trial === undefined ? {} : { trial: options.trial };
  if (same && !options.inPlace) {
    writeHistory(false, history.state, formatRoute({ story: id, params: readRouteParams() }));
    if (options.fromTrial || options.trial !== undefined) {
      stamp({ ...readRouteEntry(), ...(options.fromTrial ? { fromTrial: true } : {}), ...trial }, location.hash);
    }
    announceRewrite();
    return;
  }
  const hash = formatRoute({ story: id, params: {} });
  const from = readRouteEntry();
  // The story the URL names is unchanged, so there is no hash change to announce; the entry is still a new one.
  if (same) writeHistory(true, null, hash);
  else location.hash = hash;
  const inPlace = options.inPlace ?? false;
  const swaps = from.swaps === undefined ? {} : { swaps: from.swaps + (inPlace ? 1 : 0) };
  stamp({ step: from.step + 1, inPlace, ...swaps, ...(options.fromTrial ? { fromTrial: true } : {}), ...trial }, hash);
  // The new entry dropped every entry after the one left, records and all.
  dropStepsFrom(from.step + 1);
  if (options.swap) swapsAt.set(from.step + 1, options.swap);
  dropUnheldSlots();
  if (same) announceRewrite();
}

/** Records on the current entry that its story is in trial `id`, as a history step that swapped a trial learns. */
export function stampRouteTrial(id: string): void {
  const entry = readRouteEntry();
  if (entry) stamp({ ...entry, trial: id }, location.hash);
}

/**
 * An in-place swap a history entry records: the trial it changed, as `slot`, a token that follows the trial through
 * every swap since (each mints a new trial id), and the story it showed before and after.
 */
export interface InPlaceSwap {
  slot: object;
  from: string;
  to: string;
}

/**
 * Per history step, the in-place swap writing it made. Not kept across a reload, after which Back reads the stamps.
 * Module-wide, as window.history is, which outlives any workshop mounted over it.
 */
const swapsAt = new Map<number, InPlaceSwap>();
/** Per trial id, its slot: the trial's token across swaps, kept while a recorded swap holds it. */
const slots = new Map<string, object>();

/** Drops the swaps recorded at step `step` and after: a new entry there means the browser dropped those entries. */
function dropStepsFrom(step: number): void {
  for (const at of [...swapsAt.keys()]) if (at >= step) swapsAt.delete(at);
}

/** Drops each slot no recorded swap holds, since nothing will look it up again. */
function dropUnheldSlots(): void {
  const held = new Set([...swapsAt.values()].map((swap) => swap.slot));
  for (const [trialId, slot] of [...slots]) if (!held.has(slot)) slots.delete(trialId);
}

/** Trial `trialId`'s slot, if a swap has ever named it. */
export const slotOf = (trialId: string): object | undefined => slots.get(trialId);

/** What a swap is made through: the lab, or a chrome context over it. */
export type TrialSwapper = Pick<LabContextValue, 'trials' | 'swapTrial'>;

/**
 * Swaps trial `trialId` to `to` through `lab`, its slot moving to the trial's new id, which it returns (null when
 * nothing swapped). Every swap of a trial's story goes through here, so a recorded swap finds its trial after later ones.
 */
export function swapFollowing(lab: Pick<TrialSwapper, 'swapTrial'>, trialId: string, to: string, options?: Parameters<TrialSwapper['swapTrial']>[2]): string | null {
  const slot = slots.get(trialId);
  const next = lab.swapTrial(trialId, to, options);
  if (next === null) return null;
  if (slot) {
    slots.delete(trialId);
    slots.set(next, slot);
  }
  return next;
}

/**
 * A click's in-place swap: trial `trialId` swaps to story `to`, and a new history entry names it, recording the swap
 * so that Back undoes it in that trial and Forward redoes it, whatever the URL named when it was made.
 */
export function swapInPlace(lab: TrialSwapper, trialId: string, to: string): void {
  const from = lab.trials.find((trial) => trial.id === trialId)?.instrumentName;
  if (!slots.has(trialId)) slots.set(trialId, {});
  const slot = slots.get(trialId)!;
  const made = swapFollowing(lab, trialId, to);
  setRoute(to, { inPlace: true, ...(made === null ? {} : { trial: made }), ...(from === undefined ? {} : { swap: { slot, from, to } }) });
}

/**
 * The recorded swaps a history move from step `from` to step `to` crosses, in the order to replay them, with whether
 * each is undone; null when it crosses none, as after a reload, which leaves the stamps to say what to do.
 */
export function swapsCrossed(from: RouteEntry, to: RouteEntry): { swap: InPlaceSwap; undo: boolean }[] | null {
  const out: { swap: InPlaceSwap; undo: boolean }[] = [];
  const undo = to.step < from.step;
  const [first, last] = undo ? [from.step, to.step + 1] : [from.step + 1, to.step];
  for (let step = first; undo ? step >= last : step <= last; step += undo ? -1 : 1) {
    const swap = swapsAt.get(step);
    if (swap) out.push({ swap, undo });
  }
  return out.length > 0 ? out : null;
}

/** Whether the current entry was written for a trial already showing its story; asking clears it, so it answers yes once. */
export function takeRouteFromTrial(): boolean {
  const entry = readRouteEntry();
  if (!entry?.fromTrial) return false;
  const { fromTrial: _taken, ...rest } = entry;
  stamp(rest, location.hash);
  return true;
}

/** The story the URL names, and `setRoute` to name another. */
export function useRoute(): [string | null, typeof setRoute] {
  const [route, setCurrent] = useState(readRoute);
  const sync = (): void => {
    // An entry the browser arrived at without forge's state is numbered now, before anything reads it.
    readRouteEntry();
    setCurrent(readRoute());
  };
  useWindowEvent('hashchange', sync);
  useWindowEvent('popstate', () => void readRouteEntry());
  // The hash may have changed between the first render and the listener arriving.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- re-reads the hash once, on mount
  useEffect(sync, []);
  return [route, setRoute];
}

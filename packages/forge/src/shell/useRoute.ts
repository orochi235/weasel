import { useLatest, useWindowEvent } from '@weasel-js/react';
import { after, createEmitter } from '@weasel-js/registry';
import { useEffect, useState } from 'react';
import { formatRoute, parseRoute } from '../route/url';
import { dropSwapsFrom, dropUnheldSlots, holdSlot, type InPlaceSwap, recordSwap, swapFollowing, type TrialSwapper } from './routeSwaps';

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
 * element, and says whether it took. A refused write (Safari throws past its rate limit) leaves the address as it was:
 * never a throw out of an effect.
 */
function writeHistory(push: boolean, state: unknown, hash: string): boolean {
  const url = new URL(location.href);
  url.hash = hash;
  try {
    if (push) history.pushState(state, '', url.href);
    else history.replaceState(state, '', url.href);
    return true;
  } catch {
    return false;
  }
}

/** Params written but not yet in the URL: the hash they were made over, and the hash they make. */
interface UnwrittenParams {
  over: string;
  next: string;
}

/** Unwritten params of the entry at `step`, and the cancel of their wait. */
interface WaitingParams extends UnwrittenParams {
  step: number;
  stop: () => void;
}

let waiting: WaitingParams | null = null;
/**
 * Per history step, the params still waiting when the browser left its entry, which can be written only once it is
 * reached again. Not kept across a reload.
 */
const filed = new Map<number, UnwrittenParams>();

/** The hash the URL holds, or will once the waiting params are written. */
function shownHash(): string {
  return waiting && waiting.over === location.hash ? waiting.next : location.hash;
}

function endWait(): WaitingParams | null {
  const wait = waiting;
  if (!wait) return null;
  wait.stop();
  waiting = null;
  window.removeEventListener('hashchange', readRouteEntry);
  window.removeEventListener('popstate', readRouteEntry);
  window.removeEventListener('pagehide', flushRouteParams);
  return wait;
}

/** Drops every param not yet in the URL, those of entries the browser has left included. */
export function dropRouteParams(): void {
  endWait();
  filed.clear();
}

/**
 * Squares the unwritten params with the URL being at `step`: those waiting for another entry are filed under it, those
 * waiting over a hash someone else has since replaced are dropped, and those filed under this one are written.
 */
function settleParams(step: number): void {
  if (waiting && waiting.step !== step) {
    const { step: left, over, next } = waiting;
    endWait();
    filed.set(left, { over, next });
  } else if (waiting && waiting.over !== location.hash) {
    endWait();
  }
  const held = filed.get(step);
  if (!held) return;
  filed.delete(step);
  if (held.over === location.hash) writeHistory(false, history.state, held.next);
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
  if (readRoute() === null) return;
  const { step } = readRouteEntry();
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
  waiting = { step, over, next, stop: after(PARAM_WRITE_DELAY_MS, flushRouteParams) };
  if (!wait) {
    window.addEventListener('hashchange', readRouteEntry);
    window.addEventListener('popstate', readRouteEntry);
    window.addEventListener('pagehide', flushRouteParams);
  }
}

/** The step and swap count of the last forge entry seen, so an entry forge did not write is numbered after it. */
let lastSeen: Pick<RouteEntry, 'step' | 'swaps'> | null = null;
/** The step of an entry just numbered, until another is seen: a swap made to show it is one its arrival made. */
let numbered: number | null = null;
/** An entry whose first stamp the browser refused, and the story it names, so reading it again gives the same entry. */
let unstamped: { entry: RouteEntry; story: string | null } | null = null;

function see(entry: RouteEntry): void {
  if (numbered !== entry.step) numbered = null;
  lastSeen = { step: entry.step, ...(entry.swaps === undefined ? {} : { swaps: entry.swaps }) };
}

/** The forge state the current history entry carries, if any. */
function stampedEntry(): RouteEntry | null {
  const entry = (history.state as { forgeRoute?: unknown } | null)?.forgeRoute as RouteEntry | undefined;
  return typeof entry?.step === 'number' ? entry : null;
}

/**
 * The current history entry's forge state. An entry forge did not write, such as a typed URL or a plain link, is
 * stamped as it is first read: one step after the last entry seen, and everything recorded at its step or later
 * dropped, since the browser dropped those entries to make it. Params the browser left the entry without are written.
 */
export function readRouteEntry(): RouteEntry {
  const entry = stampedEntry();
  if (entry) {
    see(entry);
    settleParams(entry.step);
    return entry;
  }
  if (unstamped && unstamped.story === readRoute()) {
    const { entry: refused } = unstamped;
    stamp(refused, location.hash);
    settleParams(refused.step);
    return refused;
  }
  const arrived: RouteEntry = { step: lastSeen ? lastSeen.step + 1 : 0, inPlace: false, swaps: lastSeen?.swaps ?? 0 };
  dropStepsFrom(arrived.step);
  dropUnheldSlots();
  settleParams(arrived.step);
  stamp(arrived, location.hash);
  numbered = arrived.step;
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
  const wrote = writeHistory(false, { ...(history.state ?? {}), forgeRoute: entry }, hash);
  if (wrote) unstamped = null;
  else if (!stampedEntry()) unstamped = { entry, story: readRoute() };
  see(entry);
}

/** Drops all that is recorded at step `step` and after: a new entry there means the browser dropped those entries. */
function dropStepsFrom(step: number): void {
  dropSwapsFrom(step);
  for (const at of [...filed.keys()]) if (at >= step) filed.delete(at);
  if (unstamped && unstamped.entry.step >= step) unstamped = null;
}

/** Goes to `hash`, which names another story, saying whether the browser did. */
function pushHash(hash: string): boolean {
  const before = location.hash;
  location.hash = hash;
  return location.hash !== before;
}

/**
 * Names story `id` in the URL; `inPlace` says it replaced the previous story in its trial. A different story starts
 * with no params, so one story's knobs never reach the next; `fromTrial` says a trial already shows it, and that
 * trial's knobs are written to the URL where they would otherwise be read from it. Naming the current story again
 * keeps the params it has, unless `inPlace`: a trial swapped to it starts afresh, so its own entry does too. Either
 * way no hash changes, so `useRouteRewrite` hears of it instead. When the browser refuses the new entry, the current one
 * and all that is recorded stay as they were.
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
  // Assigning the hash of the story already named might make no entry, so that one is pushed.
  if (!(same ? writeHistory(true, null, hash) : pushHash(hash))) {
    dropUnheldSlots();
    announceRewrite();
    return;
  }
  const inPlace = options.inPlace ?? false;
  const swaps = from.swaps === undefined ? {} : { swaps: from.swaps + (inPlace ? 1 : 0) };
  // The new entry dropped every entry after the one left, records and all.
  dropStepsFrom(from.step + 1);
  stamp({ step: from.step + 1, inPlace, ...swaps, ...(options.fromTrial ? { fromTrial: true } : {}), ...trial }, hash);
  if (options.swap) recordSwap(from.step + 1, options.swap);
  dropUnheldSlots();
  // The story the URL names is unchanged, so no hash change announces the new entry.
  if (same) announceRewrite();
}

/** Records on the current entry that its story is in trial `id`, as a history step that swapped a trial learns. */
export function stampRouteTrial(id: string): void {
  const entry = readRouteEntry();
  if (entry.trial !== id) stamp({ ...entry, trial: id }, location.hash);
}

/**
 * A click's in-place swap: trial `trialId` swaps to story `to`, and a new history entry names it, recording the swap
 * so that Back undoes it in that trial and Forward redoes it, whatever the URL named when it was made.
 */
export function swapInPlace(lab: TrialSwapper, trialId: string, to: string): void {
  const from = lab.trials.find((trial) => trial.id === trialId)?.instrumentName;
  const slot = holdSlot(trialId);
  const made = swapFollowing(lab, trialId, to);
  setRoute(to, { inPlace: true, ...(made === null ? {} : { trial: made }), ...(from === undefined ? {} : { swap: { slot, from, to } }) });
}

/**
 * Swaps `trial` to `to`, the story the URL names, and returns its new id (null when nothing swapped). For an entry just
 * numbered, a typed URL or a plain link, the entry records the swap as a click's does; for one the browser came back to
 * it does not, since the swap was not made writing it.
 */
export function swapToRoute(lab: Pick<TrialSwapper, 'swapTrial'>, trial: { id: string; story: string }, to: string, options?: Parameters<TrialSwapper['swapTrial']>[2]): string | null {
  const entry = readRouteEntry();
  const records = numbered === entry.step;
  const slot = records ? holdSlot(trial.id) : undefined;
  const made = swapFollowing(lab, trial.id, to, options);
  if (made !== null && slot) {
    numbered = null;
    recordSwap(entry.step, { slot, from: trial.story, to });
    stamp({ ...entry, inPlace: true, ...(entry.swaps === undefined ? {} : { swaps: entry.swaps + 1 }), trial: made }, location.hash);
  }
  dropUnheldSlots();
  return made;
}

/** Whether the current entry was written for a trial already showing its story; asking clears it, so it answers yes once. */
export function takeRouteFromTrial(): boolean {
  const entry = readRouteEntry();
  if (!entry.fromTrial) return false;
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

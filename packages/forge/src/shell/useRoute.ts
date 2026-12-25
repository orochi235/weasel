import type { LabContextValue } from '@weasel-js/labkit';
import { useLatest, useWindowEvent } from '@weasel-js/react';
import { createEmitter } from '@weasel-js/registry';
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

/** The story id `#/<id>` names, or null. */
export function readRoute(): string | null {
  return parseRoute(location.hash).story;
}

/** Every param after the story id: its knobs, and the workshop's reserved params. */
export function readRouteParams(): Record<string, string> {
  return { ...parseRoute(location.hash).params };
}

/**
 * Rewrites the current story's params in place, with no new history entry: `update` is handed every param and
 * returns the ones to keep. The one way anything writes a param, so knobs and reserved params do not overwrite
 * each other. A no-op when no story is named.
 */
export function replaceRouteParams(update: (params: Record<string, string>) => Record<string, string>): void {
  const { story, params } = parseRoute(location.hash);
  if (story === null) return;
  const next = formatRoute({ story, params: update({ ...params }) });
  if (next !== location.hash) history.replaceState(history.state, '', next);
}

/** The current history entry's forge state, or null for one forge did not write, such as a typed URL. */
export function readRouteEntry(): RouteEntry | null {
  const state = history.state as { forgeRoute?: unknown } | null;
  const entry = state?.forgeRoute as RouteEntry | undefined;
  return typeof entry?.step === 'number' ? entry : null;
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
  history.replaceState({ ...(history.state ?? {}), forgeRoute: entry }, '', hash);
}

/**
 * Names story `id` in the URL; `inPlace` says it replaced the previous story in its trial. A different story starts
 * with no params, so one story's knobs never reach the next; `fromTrial` says a trial already shows it, and that
 * trial's knobs are written to the URL where they would otherwise be read from it. Naming the current story again
 * keeps the params it has, unless `inPlace`: a trial swapped to it starts afresh, so its own entry does too. Either
 * way no hash changes, so `useRouteRewrite` hears of it instead.
 */
export function setRoute(id: string, options: { inPlace?: boolean; fromTrial?: boolean; trial?: string; swap?: InPlaceSwap } = {}): void {
  const same = readRoute() === id;
  const trial = options.trial === undefined ? {} : { trial: options.trial };
  if (same && !options.inPlace) {
    history.replaceState(history.state, '', formatRoute({ story: id, params: readRouteParams() }));
    if (options.fromTrial || options.trial !== undefined) {
      stamp(
        { ...(readRouteEntry() ?? { step: 0, inPlace: false, swaps: 0 }), ...(options.fromTrial ? { fromTrial: true } : {}), ...trial },
        location.hash,
      );
    }
    announceRewrite();
    return;
  }
  const hash = formatRoute({ story: id, params: {} });
  const from = readRouteEntry() ?? { step: 0, inPlace: false, swaps: 0 };
  stamp(from, location.hash);
  // The story the URL names is unchanged, so there is no hash change to announce; the entry is still a new one.
  if (same) history.pushState(null, '', hash);
  else location.hash = hash;
  const inPlace = options.inPlace ?? false;
  const swaps = from.swaps === undefined ? {} : { swaps: from.swaps + (inPlace ? 1 : 0) };
  stamp({ step: from.step + 1, inPlace, ...swaps, ...(options.fromTrial ? { fromTrial: true } : {}), ...trial }, hash);
  // A step number once held by an entry history has since dropped is this entry's now, record and all.
  swapsAt.delete(from.step + 1);
  if (options.swap) swapsAt.set(from.step + 1, options.swap);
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

/** Per history step, the in-place swap writing it made. Not kept across a reload, after which Back reads the stamps. */
const swapsAt = new Map<number, InPlaceSwap>();
/** Per trial id, its slot: the trial's token across swaps. */
const slots = new Map<string, object>();

/** Trial `trialId`'s slot, if a swap has ever named it. */
export const slotOf = (trialId: string): object | undefined => slots.get(trialId);

/** What a swap is made through: the lab, or a chrome context over it. */
export type TrialSwapper = Pick<LabContextValue, 'trials' | 'swapTrial'>;

/**
 * Swaps trial `trialId` to `to` through `lab`, its slot moving to the trial's new id, which it returns (null when
 * nothing swapped). Every swap of a trial's story goes through here, so a recorded swap finds its trial after later ones.
 */
export function swapFollowing(lab: Pick<TrialSwapper, 'swapTrial'>, trialId: string, to: string, options?: Parameters<TrialSwapper['swapTrial']>[2]): string | null {
  const slot = slots.get(trialId) ?? {};
  const next = lab.swapTrial(trialId, to, options);
  if (next === null) return null;
  slots.delete(trialId);
  slots.set(next, slot);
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
  const sync = (): void => setCurrent(readRoute());
  useWindowEvent('hashchange', sync);
  // The hash may have changed between the first render and the listener arriving.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- re-reads the hash once, on mount
  useEffect(sync, []);
  return [route, setRoute];
}

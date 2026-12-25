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
export function setRoute(id: string, options: { inPlace?: boolean; fromTrial?: boolean; trial?: string } = {}): void {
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
  if (same) announceRewrite();
}

/** Records on the current entry that its story is in trial `id`, as a history step that swapped a trial learns. */
export function stampRouteTrial(id: string): void {
  const entry = readRouteEntry();
  if (entry) stamp({ ...entry, trial: id }, location.hash);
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

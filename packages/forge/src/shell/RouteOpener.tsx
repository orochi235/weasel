import { type LabContextValue, useLabContext } from '@weasel-js/labkit';
import type { ConfigSchema } from '@weasel-js/labkit/config';
import { useWindowEvent } from '@weasel-js/react';
import { useEffect, useRef, useState } from 'react';
import { linkedConfig } from './RouteKnobs';
import { slotOf, swapFollowing, swapsCrossed } from './routeSwaps';
import { crossesInPlace, readRoute, readRouteEntry, readRouteParams, type RouteEntry, stampRouteTrial, swapToRoute, useRoute } from './useRoute';

/** A trial as the swaps made since the lab's last commit leave it; `was` is its id in that commit. */
interface Shown {
  was: string;
  id: string;
  story: string;
}

/** Each trial of `lab` as `swapped`, by committed id, leaves it. Forgets the swaps the commit has caught up with. */
function trialsNow(lab: LabContextValue, swapped: Map<string, Omit<Shown, 'was'>>): Shown[] {
  const committed = new Set(lab.trials.map((trial) => trial.id));
  for (const was of [...swapped.keys()]) if (!committed.has(was)) swapped.delete(was);
  return lab.trials.map((trial) => ({ was: trial.id, ...(swapped.get(trial.id) ?? { id: trial.id, story: trial.instrumentName }) }));
}

/** The destination entry's knobs and pins, applied before a new trial initializes. */
function linkedOptions(lab: LabContextValue, route: string) {
  const schema = lab.instruments.find((i) => i.name === route)?.config as ConfigSchema<unknown> | undefined;
  const config = schema ? linkedConfig(schema, readRouteParams()) : {};
  return Object.keys(config).length > 0 ? { config } : undefined;
}

/** Replays the recorded swaps moving from `left` to `entry` crosses, each in its own trial of `shown`, telling
 *  `followed` of each. Null when it crosses none. */
function replaySwaps(lab: LabContextValue, shown: readonly Shown[], left: RouteEntry, entry: RouteEntry, followed: (trial: Shown, next: string, story: string) => void): string | null | undefined {
  const replays = swapsCrossed(left, entry);
  if (!replays) return undefined;
  const reached = readRoute();
  let made: string | null = null;
  for (const { swap, undo } of replays) {
    const [was, becomes] = undo ? [swap.to, swap.from] : [swap.from, swap.to];
    const trial = shown.find((t) => slotOf(t.id) === swap.slot);
    if (!trial || trial.story !== was || !lab.instruments.some((i) => i.name === becomes)) continue;
    const next = swapFollowing(lab, trial.id, becomes, becomes === reached ? linkedOptions(lab, becomes) : undefined);
    if (next === null) continue;
    followed(trial, next, becomes);
    if (becomes === reached) made = next;
  }
  return made;
}

/** The trial the route `from` was in: the one its entry names while it shows that story, else the first that does. */
const trialOf = (from: { route: string | null; entry: RouteEntry }, shown: readonly Shown[]): Shown | undefined =>
  shown.find((trial) => trial.id === from.entry.trial && trial.story === from.route) ?? shown.find((trial) => trial.story === from.route);

/**
 * Shows the story the route names when no trial shows it, once per route, so closing that trial sticks. A history step
 * across in-place swaps this session recorded undoes or redoes each one, in order, in the trial that made it, if that
 * trial is still open. A step across one with no record, as after a reload, goes into the trial the entry it left
 * names even if another trial already shows the destination. With no named trial, an already shown story stays put;
 * otherwise the previous route’s trial or the focused trial takes the destination. Only a lab
 * with no trial at all gets a new one: another trial is what Shift-click is for.
 */
export function RouteOpener() {
  const lab = useLabContext();
  const [route] = useRoute();
  const handled = useRef<string | null>(null);
  const last = useRef({ route: readRoute(), entry: readRouteEntry() });
  // The entry a history move left, until the effect replays the swaps it crossed. A move between two entries naming
  // one story fires no hashchange, so it is heard here.
  const moved = useRef<RouteEntry | null>(null);
  const historyFrom = useRef<RouteEntry | null>(null);
  const [moves, setMoves] = useState(0);
  const left = useRef(readRouteEntry());
  const swapped = useRef(new Map<string, Omit<Shown, 'was'>>());
  // The trial the route being left was in, from before the replays until the route catches up with the move.
  const source = useRef<string | null>(null);
  useWindowEvent('popstate', () => {
    moved.current ??= left.current;
    setMoves((n) => n + 1);
  });
  useEffect(() => {
    // The entry arrived at learns the trial its story is now in, so a step over it after a reload finds that trial.
    const arrived = (made: string | null | undefined) => {
      if (!made) return;
      stampRouteTrial(made);
      if (last.current.route === readRoute()) last.current = { ...last.current, entry: readRouteEntry() };
    };
    const entry = readRouteEntry();
    const leaving = moved.current?.step !== entry.step ? moved.current : null;
    moved.current = null;
    left.current = entry;
    const from = last.current;
    if (route !== from.route) last.current = { route, entry };
    const shown = trialsNow(lab, swapped.current);
    const follow = (trial: Shown, id: string, story: string) => {
      if (source.current === trial.id) source.current = id;
      swapped.current.set(trial.was, { id, story });
      Object.assign(trial, { id, story });
    };
    if (leaving) {
      historyFrom.current ??= leaving;
      source.current ??= trialOf({ ...from, entry: leaving }, shown)?.id ?? null;
    }
    const replayed = leaving ? replaySwaps(lab, shown, leaving, entry, follow) : undefined;
    arrived(replayed);
    const reached = readRoute();
    // The URL already names where the move went, though `route` may not until its hashchange: a replay that shows it
    // there settles that route.
    if (replayed !== undefined && reached !== null && shown.some((trial) => trial.story === reached)) handled.current = reached;
    // Until that hashchange `route` is the story just left, which must not be opened again in the focused trial.
    if (route !== reached) return;
    const sourceId = source.current ?? trialOf(from, shown)?.id;
    source.current = null;
    const historyEntry = historyFrom.current;
    historyFrom.current = null;
    // Leaving every route ends the one handled, so coming back to it (Forward, or the hash typed again) opens it anew.
    if (route === null) {
      handled.current = null;
      return;
    }
    if (handled.current === route || !lab.instruments.some((i) => i.name === route)) return;
    handled.current = route;
    const crossed = crossesInPlace(from.entry, last.current.entry);
    const named = historyEntry && crossesInPlace(historyEntry, entry)
      ? shown.find((trial) => trial.was === historyEntry.trial)
      : undefined;
    if (named ? named.story === route : shown.some((trial) => trial.story === route)) return;
    const target =
      named ??
      (crossed ? shown.find((trial) => trial.id === sourceId) : undefined) ??
      shown.find((trial) => trial.was === lab.focusedTrialId) ??
      shown[0];
    const options = linkedOptions(lab, route);
    const made = target ? swapToRoute(lab, target, route, options) : lab.addTrial(route, options);
    if (target && made !== null) follow(target, made, route);
    arrived(made);
  }, [route, lab, moves]);
  return null;
}

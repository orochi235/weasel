import { HOME_VIEW, fitViewToPage, pageInView, useLatest, type PlacedPage, type View } from '@weasel-js/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { sendView, type ViewSink } from './usePageSettle';

type Dimensions = { width: number; height: number };

type Visit = { id: string; from: View; to: View | null; deferred?: boolean };

/** A page and its place in the order, which outlives the page so what took its place can be found. */
type Place = { id: string; index: number };

function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;
}

function measured(dims: Dimensions): boolean {
  return dims.width > 0 && dims.height > 0;
}

const shifted = (view: View, by: { x: number; y: number }): View => ({ ...view, x: view.x + by.x, y: view.y + by.y });

/** How far page `was` has moved in `placed`, or `null` when it has not, or is gone. */
function displacement(was: PlacedPage | undefined, placed: readonly PlacedPage[]): { x: number; y: number } | null {
  const now = was && placed.find((page) => page.id === was.id);
  return now && (now.x !== was.x || now.y !== was.y) ? { x: now.x - was.x, y: now.y - was.y } : null;
}

/** The page at `place`, or once it is deleted the one that took its place, the last page if it was at the end. */
function pageAtPlace(placed: readonly PlacedPage[], place: Place | null): PlacedPage | undefined {
  if (place === null) return undefined;
  return placed.find((page) => page.id === place.id) ?? placed[Math.min(place.index, placed.length - 1)];
}

/** What the last commit showed: the view, and the page it was held to be on. */
interface Committed { view: View; on: PlacedPage | undefined }

/** Sends the view after the page it was on when an edit lays that page out somewhere else, at once, and answers that
 *  view from the render the edit arrives in. A view the host moved in that same render, or one on its way to page
 *  `visiting`, is left alone. */
function usePageFollow(
  placed: readonly PlacedPage[], view: View, setView: ViewSink, visiting: string | undefined,
  committedRef: { readonly current: Committed },
) {
  // `to` stands in for the host's view while that is still `from`.
  const [laid, setLaid] = useState<{ placed: readonly PlacedPage[]; follow: { from: View; to: View } | null }>({ placed, follow: null });
  const sinkRef = useLatest(setView);
  let by: { x: number; y: number } | null = null;
  let { follow } = laid;
  if (follow && !sameView(view, follow.from)) follow = null;
  if (laid.placed !== placed) {
    const was = committedRef.current;
    const seen = follow?.to ?? view;
    const stays = sameView(seen, was.view) && (visiting === undefined || visiting === was.on?.id);
    by = stays ? displacement(was.on, placed) : null;
    if (by) follow = { from: view, to: shifted(seen, by) };
  }
  if (laid.placed !== placed || laid.follow !== follow) setLaid({ placed, follow });
  const to = laid.follow?.to;
  useLayoutEffect(() => {
    if (to === undefined) return;
    const sink = sinkRef.current;
    if (typeof sink === 'function') sink(to);
    else sink.set(to);
  }, [to, sinkRef]);
  return { view: follow?.to ?? view, by };
}

/**
 * Which page the view is on (`current`) and which it is held to be on (`held`: the page gone to while its view holds,
 * else the current one or the last), with the view kept on the held page when the pages are laid out again.
 */
export function usePageVisit(
  placed: readonly PlacedPage[], given: View, dims: Dimensions, setView: ViewSink,
  fit: { padding: number; minScale?: number | undefined },
) {
  const [stored, setVisit] = useState<Visit | null>(null);
  const committedRef = useRef<Committed>({ view: given, on: undefined });
  const { view, by } = usePageFollow(placed, given, setView, stored?.id, committedRef);
  const [last, setLast] = useState<Place | null>(null);
  const latest = useLatest({ view, dims, setView, fit });
  const show = useCallback((page: PlacedPage | null | undefined) => {
    if (!page) return;
    const { view: from, dims, setView, fit } = latest.current;
    const to = measured(dims) ? fitViewToPage(page, dims, from, fit) ?? HOME_VIEW : null;
    setVisit({ id: page.id, from, to });
    setLast({ id: page.id, index: page.index });
    if (to) sendView(setView, to);
  }, [latest]);

  let visit = stored;
  if (visit && by) {
    visit = { ...visit, from: shifted(visit.from, by), to: visit.to && shifted(visit.to, by) };
    setVisit(visit);
  }
  const current = measured(dims) ? pageInView(placed, view, dims) : null;
  const chosen = visit ? placed.find((page) => page.id === visit.id) : undefined;
  if (visit && chosen && visit.to === null && measured(dims)) {
    const to = fitViewToPage(chosen, dims, view, fit) ?? HOME_VIEW;
    setVisit({ id: chosen.id, from: view, to, deferred: true });
  }
  const atTarget = visit?.to != null && sameView(view, visit.to);
  const active = chosen && visit && (visit.to === null || atTarget || sameView(view, visit.from));
  if (visit && !active) setVisit(null);

  const held = active ? chosen : current ?? pageAtPlace(placed, last);
  // A deleted page stays the last one, so undoing the delete makes it the held page again.
  const on = active || current ? held : placed.find((page) => page.id === last?.id);
  if (on && (on.id !== last?.id || on.index !== last.index)) setLast({ id: on.id, index: on.index });

  const deferred = active && visit?.deferred ? visit.to : null;
  useEffect(() => {
    if (deferred) sendView(latest.current.setView, deferred);
  }, [deferred, latest]);
  useLayoutEffect(() => { committedRef.current = { view, on }; });

  return { view, current: current?.id ?? null, held, shown: held ?? placed[0] ?? null, show, preferred: atTarget ? chosen : undefined };
}

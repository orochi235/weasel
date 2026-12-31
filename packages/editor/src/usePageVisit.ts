import { HOME_VIEW, fitViewToPage, normalizeView, pageInView, sameView, type PlacedPage } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { sendView, type ViewSink } from './usePageSettle';

type Dimensions = { width: number; height: number };
type Fit = { padding: number; minScale?: number | undefined; fitPage?: ((id: string) => void) | undefined; followPage: boolean };

type Visit = {
  page: PlacedPage;
  dims: Dimensions;
  from: View;
  to: View | null;
  arrived?: true;
  dispatch?: { to: View; shift: boolean } | undefined;
};

function headingTo(sink: ViewSink, to: View): boolean {
  const target = typeof sink === 'function' ? null : sink.animationTarget?.();
  return target != null && sameView(normalizeView(target), normalizeView(to));
}

/** A page and its place in the order, which outlives the page so what took its place can be found. */
export type PageLocation = { id: string; index: number };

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
export function pageAtPlace(placed: readonly PlacedPage[], place: PageLocation | null): PlacedPage | undefined {
  if (place === null) return undefined;
  return placed.find((page) => page.id === place.id) ?? placed.find((page) => page.index >= place.index) ?? placed.at(-1);
}

/** What the last commit showed: the view, and the page it was held to be on. */
interface Committed { view: View; on: PlacedPage | undefined; visit: Visit | null }

/** Sends the view after the page it was on when an edit lays that page out somewhere else, at once, and answers that
 *  view from the render the edit arrives in. A view the host moved in that same render, or one on its way to page
 *  `visiting`, is left alone. */
function usePageFollow(
  placed: readonly PlacedPage[], view: View, setView: ViewSink, visiting: string | undefined, traveling: boolean, followPage: boolean,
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
    const stays = followPage && !traveling && sameView(seen, was.view) && (visiting === undefined || visiting === was.on?.id);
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

function useShowPage(
  view: View, dims: Dimensions, setView: ViewSink, fit: Fit,
  setVisit: (visit: Visit | null) => void, setLast: (place: PageLocation) => void,
) {
  const latest = useLatest({ view, dims, setView, fit });
  return useCallback((page: PlacedPage | null | undefined) => {
    if (!page) return;
    const { view: from, dims, setView, fit } = latest.current;
    setLast({ id: page.id, index: page.index });
    if (fit.fitPage !== undefined) {
      setVisit(null);
      fit.fitPage(page.id);
      return;
    }
    const to = measured(dims) ? normalizeView(fitViewToPage(page, dims, from, fit) ?? HOME_VIEW) : null;
    setVisit({ page, dims, from, to });
    if (to) sendView(setView, to);
  }, [latest, setVisit, setLast]);
}

/**
 * Which page the view is on (`current`) and which it is held to be on (`held`: the page gone to while its view holds,
 * else the current one or the last), with the view kept on the held page when the pages are laid out again.
 */
export function usePageVisit(
  placed: readonly PlacedPage[], visible: readonly PlacedPage[], given: View, dims: Dimensions, setView: ViewSink,
  fit: Fit,
) {
  const [stored, setVisit] = useState<Visit | null>(null);
  const committedRef = useRef<Committed>({ view: given, on: undefined, visit: null });
  const was = committedRef.current;
  const inFlight = stored?.to != null && !stored.arrived && headingTo(setView, stored.to);
  const { view, by } = usePageFollow(placed, given, setView, stored?.page.id, inFlight, fit.followPage, committedRef);
  const [last, setLast] = useState<PageLocation | null>(null);
  const latest = useLatest({ view, dims, setView, fit });
  const show = useShowPage(view, dims, setView, fit, setVisit, setLast);
  const sent = useRef<Visit['dispatch']>(undefined);

  let visit = stored;
  if (visit && by) {
    visit = { ...visit, from: shifted(visit.from, by), to: visit.to && shifted(visit.to, by) };
    setVisit(visit);
  }
  const current = measured(dims) ? pageInView(visible, view, dims) : null;
  const visiting = visit?.page.id;
  const chosen = visiting === undefined ? undefined : placed.find((page) => page.id === visiting);
  if (visit && chosen && measured(dims)) {
    const { page, dims: measuredAt } = visit;
    const moved = page.x !== chosen.x || page.y !== chosen.y || page.width !== chosen.width || page.height !== chosen.height;
    const resized = measuredAt.width !== dims.width || measuredAt.height !== dims.height;
    if (visit.to === null || (inFlight && (moved || resized))) {
      const delta = inFlight && moved ? displacement(page, placed) : null;
      const from = delta ? shifted(view, delta) : view;
      const to = normalizeView(fitViewToPage(chosen, dims, from, fit) ?? HOME_VIEW);
      if (visit.to === null || !sameView(visit.to, to)) {
        visit = { page: chosen, dims, from, to, dispatch: { to, shift: delta !== null } };
        setVisit(visit);
      }
    }
  }
  const dispatch = visit?.dispatch === sent.current ? undefined : visit?.dispatch;
  const atTarget = visit?.to != null && sameView(normalizeView(view), visit.to);
  const traveling = !!(chosen && visit?.to && !atTarget && !visit.arrived
    && (dispatch || headingTo(setView, visit.to)));
  const active = chosen && visit && (visit.to === null || atTarget || traveling
    || (!visit.arrived && sameView(view, visit.from)));
  if (visit && !active) setVisit(null);
  else if (visit && atTarget && !visit.arrived && !dispatch) setVisit({ ...visit, arrived: true });

  const held = active ? chosen : current ?? pageAtPlace(visible, last);
  // A deleted page stays the last one, so undoing the delete makes it the held page again.
  const on = active || current ? held : placed.find((page) => page.id === last?.id);
  if (on && (on.id !== last?.id || on.index !== last.index)) setLast({ id: on.id, index: on.index });

  const start = visit?.from;
  useLayoutEffect(() => {
    const sink = latest.current.setView;
    if (dispatch && dispatch !== sent.current && start) {
      sent.current = dispatch;
      if (dispatch.shift && typeof sink !== 'function') sink.set(start);
      sendView(sink, dispatch.to);
    } else if (!chosen && was.visit?.to && !was.visit.arrived && headingTo(sink, was.visit.to)
      && typeof sink !== 'function') {
      sink.set(given);
    }
  }, [chosen, dispatch, given, latest, start, was.visit]);
  useLayoutEffect(() => { committedRef.current = { view, on: held, visit: active ? visit : null }; });

  return { view, current: current?.id ?? null, held, shown: held ?? visible[0] ?? null, show, preferred: atTarget ? chosen : undefined, traveling };
}

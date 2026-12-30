import { createEmitter, getOwn, sameList } from '@weasel-js/registry';
import type { LensSourceKind } from '../lens/lensTypes';
import type { Remeasurable } from '../lens/useLensRemeasure';
import type { LensCapture, LensSampler, LensSource, LensSourceStatus } from '../sources/lensSource';
import { NO_CAPTURE } from '../sources/lensSource';
import type { LensRegions } from './lensRegions';
import { createRoutedCells, reportDelegateError } from './routedCells';
import {
  delegatePoint,
  delegateRequest,
  type RoutedDelegate,
  routedParentOf,
  routeSpace,
  topBeneath,
} from './routedSpace';

/** Why a routed source has nothing to show: no region offers its kind, and it has no fallback. */
export const noRegionOffers = (kind: LensSourceKind): string => `nothing here offers ${kind}`;

/** What a region route found: the source that answers, and the innermost region's reason for refusing on the way. */
interface Route<C> {
  delegate: RoutedDelegate<C> | null;
  refusal: string | null;
}

/**
 * The source of `kind` that the region under `client` offers: the innermost region holding the topmost element
 * there that is in no lens layer and no lens's copy, walking out past regions that do not offer `kind` or whose source
 * cannot answer now, keeping the innermost such refusal. A region holding the slot itself is skipped, since a lens
 * would show its own interior.
 */
function chooseAt<C>(
  regions: LensRegions<C>,
  kind: LensSourceKind,
  slot: HTMLElement | null,
  at: LensSampler,
): Route<C> {
  const doc = at.doc ?? document;
  const top = topBeneath(doc, at.reticle);
  let refusal: string | null = null;
  for (let r = regions.regionOf(top); r; r = regions.regionOf(routedParentOf(r.element))) {
    const source = getOwn(r.sources, kind);
    if (!source || (slot && holds(r.element, slot))) continue;
    const owner = r.element.ownerDocument;
    const space = routeSpace(owner, doc);
    if (owner !== doc && !space) continue;
    const status = source.status(delegateRequest(at, space));
    if (status === true) return { delegate: { source, space }, refusal: null };
    refusal ??= status;
  }
  return { delegate: null, refusal };
}

/** Whether `outer` holds `el` as the page draws it, through shadow roots and same-origin frames. */
function holds(outer: Element, el: Element): boolean {
  for (let at: Element | null = el; at; at = routedParentOf(at)) if (at === outer) return true;
  return false;
}

interface Offer<C> {
  source: LensSource<C>;
  doc?: Document;
}

function createStatusWatch<C>(
  offeredNow: () => Offer<C>[],
  samplers: () => LensSampler[],
  changed: () => void,
) {
  let off: (() => void)[] = [];
  let statuses: (LensSourceStatus | false)[] = [];
  const statusKey = (offered: Offer<C>[], points: LensSampler[]) =>
    points.flatMap((at) =>
      offered.map(({ source, doc }) => {
        try {
          const outer = at.doc ?? document;
          const space = doc ? routeSpace(doc, outer) : null;
          return !doc || doc === outer || space ? source.status(delegateRequest(at, space)) : false;
        } catch (error) {
          reportDelegateError(error);
          return false;
        }
      }),
    );
  return {
    refresh() {
      statuses = statusKey(offeredNow(), samplers());
    },
    watch() {
      for (const unsubscribe of off) unsubscribe();
      const offered = offeredNow();
      const points = samplers();
      statuses = statusKey(offered, points);
      off = points.length
        ? [...new Set(offered.map(({ source }) => source))].map((s) =>
            s.subscribe(() => {
              const now = statusKey(offeredNow(), samplers());
              if (sameList(now, statuses)) return;
              statuses = now;
              changed();
            }),
          )
        : [];
    },
  };
}

/**
 * A source of `kind` that hands each lens cell to whichever region lies under its reticle, and to `fallback` over
 * none: so a lab's lenses show each trial through the source the trial declared. Its label and capture follow the
 * region chosen, as a sample through a lens does; a sample with no lens reads the region under its point. `remeasure` routes each lens again, for when what lies under a
 * still reticle changed, and tells subscribers when a lens moved to another source, or always for a kind that captures.
 */
export function createRoutedSource<C>(
  regions: LensRegions<C>,
  kind: LensSourceKind,
  fallback: LensSource<C> | null,
): LensSource<C> & Remeasurable {
  // Client px name a point only within one document: a lens's slot says which, else the caller does. A lab spanning an
  // opener and a popout has regions in both, so no registered region can stand in for that.
  const route = (slot: HTMLElement | null, at: LensSampler): Route<C> => {
    const found = chooseAt(regions, kind, slot, at);
    return found.delegate || !fallback
      ? found
      : { delegate: { source: fallback, space: null }, refusal: found.refusal };
  };
  const { cells, cellOf, resolveAt, placeAll, attach } = createRoutedCells<C>(
    (slot, at) => route(slot, at).delegate,
    () => {
      watch();
      statusWatch.refresh();
    },
    () => told.emit(),
  );
  const routeFor = (at: LensSampler) => route(cellOf(at.lensId)?.slot ?? null, at);
  // A lens handed to another source changes its label, which only a subscriber's render shows.
  const told = createEmitter();
  // A region change re-places every cell first, then each subscriber re-subscribes to what is offered, then hears of
  // it: so whatever a subscriber reads then is already the new route, whichever subscribed to the registry first.
  const reoffered = createEmitter();
  let listening = 0;
  /** The source a lens shows now: its cell's, or what lies under its reticle when it has no cell attached. */
  const shownFor = (at: LensSampler) => {
    const cell = cellOf(at.lensId);
    return cell ? cell.chosen : route(null, at).delegate;
  };

  const offeredNow = (): Offer<C>[] => [
    ...regions.all().flatMap((r) => {
      const source = getOwn(r.sources, kind);
      return source ? [{ source, doc: r.element.ownerDocument }] : [];
    }),
    ...(fallback ? [{ source: fallback }] : []),
  ];
  const statusWatch = createStatusWatch(
    offeredNow,
    () => [...cells].map((cell) => resolveAt(cell.request, cell.slot)),
    () => {
      if (placeAll()) told.emit();
    },
  );

  // A region mounting or leaving under a still lens changes what it shows.
  let unwatch: (() => void) | null = null;
  let watchingStatuses = false;
  const watch = () => {
    if (cells.size > 0 || listening > 0)
      unwatch ??= regions.subscribe(() => {
        placeAll();
        if (cells.size > 0) statusWatch.watch();
        reoffered.emit();
        told.emit();
      });
    else {
      unwatch?.();
      unwatch = null;
    }
    if (cells.size > 0 !== watchingStatuses) {
      watchingStatuses = cells.size > 0;
      statusWatch.watch();
    }
  };

  function subscribe(listener: () => void) {
    let offs: (() => void)[] = [];
    const rewatch = () => {
      for (const off of offs) off();
      offs = [...new Set(offeredNow().map(({ source }) => source))].map((s) =>
        s.subscribe(listener),
      );
    };
    rewatch();
    const offReoffered = reoffered.subscribe(rewatch);
    const offTold = told.subscribe(listener);
    listening++;
    watch();
    let live = true;
    return () => {
      if (!live) return;
      live = false;
      offReoffered();
      offTold();
      for (const off of offs) off();
      listening--;
      watch();
    };
  }

  return makeSource(kind, {
    placeAll,
    notify: told.emit,
    subscribe,
    attach,
    resolveAt,
    routeFor,
    shownFor,
    route,
    fallback,
    regions,
  });
}

interface RoutedSourceOps<C> {
  placeAll(): boolean;
  notify(): void;
  subscribe(listener: () => void): () => void;
  attach: LensSource<C>['attach'];
  resolveAt<T extends LensSampler>(at: T): T;
  routeFor(at: LensSampler): Route<C>;
  shownFor(at: LensSampler): RoutedDelegate<C> | null;
  route(slot: HTMLElement | null, at: LensSampler): Route<C>;
  fallback: LensSource<C> | null;
  regions: LensRegions<C>;
}

function makeSource<C>(
  kind: LensSourceKind,
  {
    placeAll,
    notify,
    subscribe,
    attach,
    resolveAt,
    routeFor,
    shownFor,
    route,
    fallback,
    regions,
  }: RoutedSourceOps<C>,
): LensSource<C> & Remeasurable {
  const source: Omit<LensSource<C>, 'produces' | 'capture'> & Remeasurable = {
    kind,
    remeasure() {
      const changed = placeAll();
      // What lies under a still reticle may have moved, which only a new capture shows: a Difference view or Pixel grid
      // captures with no cell attached, so a pixels kind tells its subscribers every time.
      if (changed || kind !== 'live') notify();
    },
    label(request) {
      const at = resolveAt(request);
      const shown = shownFor(at);
      return shown?.source.label(delegateRequest(at, shown.space)) ?? '';
    },
    status(at): LensSourceStatus {
      if (at) {
        // What the lens at `at` would be handed: a region's source only when it answers, else the fallback.
        const resolved = resolveAt(at);
        const { delegate: shown, refusal } = routeFor(resolved);
        if (shown && shown.source !== fallback) return true;
        const own = fallback ? fallback.status(resolved) : null;
        if (own === true) return true;
        return refusal ?? own ?? noRegionOffers(kind);
      }
      if (fallback?.status() === true) return true;
      return regions.all().some((r) => getOwn(r.sources, kind)?.status() === true)
        ? true
        : noRegionOffers(kind);
    },
    subscribe,
    sample: (client, through, doc) => {
      const at = through
        ? resolveAt({ ...through, doc: doc ?? through.doc })
        : { lensId: '', reticle: client, doc: doc ?? document };
      const shown = through ? shownFor(at) : route(null, at).delegate;
      return (
        shown?.source.sample?.(
          delegatePoint(client, shown.space),
          through ? delegateRequest(at, shown.space) : undefined,
          shown.space?.doc ?? at.doc,
        ) ?? null
      );
    },
    attach,
  };
  // A routed Live source draws DOM wherever it routes, and has no capture of its own to offer.
  if (kind === 'live') return { ...source, produces: 'dom' };
  return {
    ...source,
    produces: 'pixels',
    // What the delegate under a lens makes: a DOM Revision or Reference gets one cell, not one per DPR.
    producesAt(at) {
      const resolved = resolveAt(at);
      const shown = routeFor(resolved).delegate;
      return shown
        ? (shown.source.producesAt?.(delegateRequest(resolved, shown.space)) ??
            shown.source.produces)
        : 'pixels';
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      // A capture carries its own reticle, which may be ahead of the cell's last update: route at that point.
      const resolved = resolveAt(request);
      const { delegate: shown, refusal } = routeFor(resolved);
      if (!shown) return { reason: refusal ?? noRegionOffers(kind) };
      return shown.source.capture
        ? shown.source.capture(delegateRequest(resolved, shown.space))
        : { reason: NO_CAPTURE };
    },
  };
}

import { composedParentOf } from '@weasel-js/gestures';
import { createEmitter, getOwn, sameList } from '@weasel-js/registry';
import type { LensSourceKind } from '../lens/lensTypes';
import type { Remeasurable } from '../lens/useLensRemeasure';
import type {
  LensCapture,
  LensSampler,
  LensSource,
  LensSourceHandle,
  LensSourceRequest,
  LensSourceStatus,
} from '../sources/lensSource';
import { NO_CAPTURE } from '../sources/lensSource';
import type { LensRegions } from './lensRegions';
import { elementsBeneath } from './probeUnderLens';

/** Why a routed source has nothing to show: no region offers its kind, and it has no fallback. */
export const noRegionOffers = (kind: LensSourceKind): string => `nothing here offers ${kind}`;

/** What a region route found: the source that answers, and the innermost region's reason for refusing on the way. */
interface Route<C> {
  source: LensSource<C> | null;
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
  const top = elementsBeneath(at.doc ?? document, at.reticle)[0] ?? null;
  let refusal: string | null = null;
  for (let r = regions.regionOf(top); r; r = regions.regionOf(composedParentOf(r.element))) {
    const source = getOwn(r.sources, kind);
    if (!source || (slot && holds(r.element, slot))) continue;
    const status = source.status(at);
    if (status === true) return { source, refusal: null };
    refusal ??= status;
  }
  return { source: null, refusal };
}

/** Whether `outer` holds `el` as the page draws it, through any shadow root between them. */
function holds(outer: Element, el: Element): boolean {
  for (let at: Element | null = el; at; at = composedParentOf(at)) if (at === outer) return true;
  return false;
}

/** One lens cell: its slot, its latest request, the source it was handed to, and that source's handle. */
interface RoutedCell<C> {
  slot: HTMLElement;
  request: LensSourceRequest<C>;
  chosen: LensSource<C> | null;
  handle: LensSourceHandle<C> | null;
  placing: boolean;
  pending: boolean;
}

function takeHandle<C>(cell: RoutedCell<C>): LensSourceHandle<C> | null {
  const handle = cell.handle;
  cell.handle = null;
  cell.chosen = null;
  return handle;
}

function reportDelegateError(error: unknown): void {
  console.error('weasel: a lens source threw', error);
}

function detachDelegate<C>(handle: LensSourceHandle<C> | null): void {
  try {
    handle?.detach();
  } catch (error) {
    reportDelegateError(error);
  }
}

function detachCell<C>(cell: RoutedCell<C>): void {
  detachDelegate(takeHandle(cell));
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
  const cells = new Set<RoutedCell<C>>();
  // Client px name a point only within one document: a lens's slot says which, else the caller does. A lab spanning an
  // opener and a popout has regions in both, so no registered region can stand in for that.
  const route = (slot: HTMLElement | null, at: LensSampler): Route<C> => {
    const found = chooseAt(regions, kind, slot, at);
    return found.source ? found : { source: fallback, refusal: found.refusal };
  };
  const cellOf = (lensId: string) => {
    for (const cell of cells) if (cell.request.lensId === lensId) return cell;
    return null;
  };
  const resolveAt = <T extends LensSampler>(at: T, slot = cellOf(at.lensId)?.slot): T => ({
    ...at,
    doc: slot?.ownerDocument ?? at.doc ?? document,
  });
  const routeFor = (at: LensSampler) => route(cellOf(at.lensId)?.slot ?? null, at);

  const place = (cell: RoutedCell<C>): boolean => {
    if (cell.placing) {
      cell.pending = true;
      return false;
    }
    cell.placing = true;
    let changed = false;
    let sent: LensSourceRequest<C> | undefined;
    try {
      do {
        cell.pending = false;
        const current = cell.request;
        const request = resolveAt(current, cell.slot);
        const next = route(cell.slot, request).source;
        if (!cells.has(cell)) break;
        if (next === cell.chosen) {
          if (sent !== current) cell.handle?.update(request);
        } else {
          changed = true;
          detachCell(cell);
          if (!cells.has(cell)) break;
          const handle = next?.attach(cell.slot, request) ?? null;
          if (!cells.has(cell)) {
            detachDelegate(handle);
            break;
          }
          cell.handle = handle;
          cell.chosen = next;
        }
        sent = current;
      } while (cells.has(cell) && cell.pending);
      return changed;
    } finally {
      cell.placing = false;
    }
  };
  // A lens handed to another source changes its label, which only a subscriber's render shows.
  const told = createEmitter();
  // A region change re-places every cell first, then each subscriber re-subscribes to what is offered, then hears of
  // it: so whatever a subscriber reads then is already the new route, whichever subscribed to the registry first.
  const reoffered = createEmitter();
  let listening = 0;
  /** The source a lens shows now: its cell's, or what lies under its reticle when it has no cell attached. */
  const shownFor = (at: LensSampler) => {
    const cell = cellOf(at.lensId);
    return cell ? cell.chosen : route(null, at).source;
  };

  const placeAll = () => {
    let changed = false;
    for (const cell of [...cells]) {
      if (!cells.has(cell)) continue;
      try {
        changed = place(cell) || changed;
      } catch (error) {
        detachCell(cell);
        reportDelegateError(error);
      }
    }
    return changed;
  };
  const offeredNow = () => [
    ...new Set([
      ...regions.all().flatMap((r) => getOwn(r.sources, kind) ?? []),
      ...(fallback ? [fallback] : []),
    ]),
  ];
  // An offered source that starts or stops answering changes where a still lens routes. A stack source tells its
  // subscribers on every paint and each placement is a hit test, so cells are placed again only when a status moved.
  let offStatuses: (() => void)[] = [];
  let statuses: (LensSourceStatus | false)[] = [];
  const statusKey = () => {
    const offered = offeredNow();
    return [...cells].flatMap((cell) => {
      const at = resolveAt(cell.request, cell.slot);
      return offered.map((source) => {
        try {
          return source.status(at);
        } catch (error) {
          reportDelegateError(error);
          return false;
        }
      });
    });
  };
  const watchStatuses = () => {
    for (const off of offStatuses) off();
    statuses = statusKey();
    offStatuses =
      cells.size > 0
        ? offeredNow().map((s) =>
            s.subscribe(() => {
              const now = statusKey();
              if (sameList(now, statuses)) return;
              statuses = now;
              if (placeAll()) told.emit();
            }),
          )
        : [];
  };

  // A region mounting or leaving under a still lens changes what it shows.
  let unwatch: (() => void) | null = null;
  let watchingStatuses = false;
  const watch = () => {
    if (cells.size > 0 || listening > 0)
      unwatch ??= regions.subscribe(() => {
        placeAll();
        if (cells.size > 0) watchStatuses();
        reoffered.emit();
        told.emit();
      });
    else {
      unwatch?.();
      unwatch = null;
    }
    if (cells.size > 0 !== watchingStatuses) {
      watchingStatuses = cells.size > 0;
      watchStatuses();
    }
  };

  const source: Omit<LensSource<C>, 'produces' | 'capture'> & Remeasurable = {
    kind,
    remeasure() {
      const changed = placeAll();
      // What lies under a still reticle may have moved, which only a new capture shows: a Difference view or Pixel grid
      // captures with no cell attached, so a pixels kind tells its subscribers every time.
      if (changed || kind !== 'live') told.emit();
    },
    label(request) {
      const at = resolveAt(request);
      return shownFor(at)?.label(at) ?? '';
    },
    status(at): LensSourceStatus {
      if (at) {
        // What the lens at `at` would be handed: a region's source only when it answers, else the fallback.
        const resolved = resolveAt(at);
        const { source: shown, refusal } = routeFor(resolved);
        if (shown && shown !== fallback) return true;
        const own = fallback ? fallback.status(resolved) : null;
        if (own === true) return true;
        return refusal ?? own ?? noRegionOffers(kind);
      }
      if (fallback?.status() === true) return true;
      return regions.all().some((r) => getOwn(r.sources, kind)?.status() === true)
        ? true
        : noRegionOffers(kind);
    },
    subscribe(listener) {
      let offs: (() => void)[] = [];
      const rewatch = () => {
        for (const off of offs) off();
        offs = offeredNow().map((s) => s.subscribe(listener));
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
    },
    sample: (client, through, doc) => {
      if (through) {
        const at = resolveAt({ ...through, doc: doc ?? through.doc });
        return shownFor(at)?.sample?.(client, at, at.doc) ?? null;
      }
      const at = { lensId: '', reticle: client, doc: doc ?? document };
      return route(null, at).source?.sample?.(client, undefined, at.doc) ?? null;
    },
    attach(slot, request) {
      const cell: RoutedCell<C> = {
        slot,
        request,
        chosen: null,
        handle: null,
        placing: false,
        pending: false,
      };
      cells.add(cell);
      try {
        place(cell);
      } catch (error) {
        // The caller gets no handle to detach, so nothing of this cell may stay behind.
        cells.delete(cell);
        detachCell(cell);
        watch();
        throw error;
      }
      watch();
      statuses = statusKey();
      return {
        update(next) {
          // A detached handle is done: a late update attaches nothing.
          if (!cells.has(cell)) return;
          cell.request = next;
          const changed = place(cell);
          statuses = statusKey();
          if (changed) told.emit();
        },
        detach() {
          if (!cells.delete(cell)) return;
          try {
            takeHandle(cell)?.detach();
          } finally {
            watch();
          }
        },
      };
    },
  };
  // A routed Live source draws DOM wherever it routes, and has no capture of its own to offer.
  if (kind === 'live') return { ...source, produces: 'dom' };
  return {
    ...source,
    produces: 'pixels',
    // What the delegate under a lens makes: a DOM Revision or Reference gets one cell, not one per DPR.
    producesAt(at) {
      const resolved = resolveAt(at);
      const shown = routeFor(resolved).source;
      return shown ? (shown.producesAt?.(resolved) ?? shown.produces) : 'pixels';
    },
    async capture(request): Promise<LensCapture | { reason: string }> {
      // A capture carries its own reticle, which may be ahead of the cell's last update: route at that point.
      const resolved = resolveAt(request);
      const { source: shown, refusal } = routeFor(resolved);
      if (!shown) return { reason: refusal ?? noRegionOffers(kind) };
      return shown.capture ? shown.capture(resolved) : { reason: NO_CAPTURE };
    },
  };
}

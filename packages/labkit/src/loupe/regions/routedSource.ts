import { composedParentOf } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import type { LensSourceKind, LoupePoint } from '../lens/lensTypes';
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

/**
 * The source of `kind` that the region under `client` offers: the innermost region holding the topmost element
 * there that is in no lens layer and no lens's copy, walking out past regions that do not offer
 * `kind`. A region holding the slot itself is skipped, since a lens would show its own interior.
 */
function chooseAt<C>(
  regions: LensRegions<C>,
  kind: LensSourceKind,
  doc: Document,
  slot: HTMLElement | null,
  client: LoupePoint,
): LensSource<C> | null {
  const top = elementsBeneath(doc, client)[0] ?? null;
  for (let r = regions.regionOf(top); r; r = regions.regionOf(composedParentOf(r.element))) {
    const source = r.sources[kind];
    if (source && !(slot && holds(r.element, slot))) return source;
  }
  return null;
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
  const choose = (slot: HTMLElement | null, client: LoupePoint, doc?: Document) =>
    chooseAt(regions, kind, slot?.ownerDocument ?? doc ?? document, slot, client) ?? fallback;

  /**
   * Hands `cell` to the source under its reticle; true when that is a different source than before. The cell names a
   * source only once that source's `attach` has returned, so one that throws leaves the cell unrouted and the next
   * update or remeasure tries it again.
   */
  const place = (cell: RoutedCell<C>): boolean => {
    const next = choose(cell.slot, cell.request.reticle);
    if (next === cell.chosen) {
      cell.handle?.update(cell.request);
      return false;
    }
    const was = cell.handle;
    cell.handle = null;
    cell.chosen = null;
    was?.detach();
    if (next) cell.handle = next.attach(cell.slot, cell.request);
    cell.chosen = next;
    return true;
  };
  // A lens handed to another source changes its label, which only a subscriber's render shows.
  const told = createEmitter();
  // A region change re-places every cell first, then each subscriber re-subscribes to what is offered, then hears of
  // it: so whatever a subscriber reads then is already the new route, whichever subscribed to the registry first.
  const reoffered = createEmitter();
  let listening = 0;
  /** The source a lens shows now: its cell's, or what lies under its reticle when it has no cell attached. */
  const shownFor = ({ lensId, reticle, doc }: LensSampler) => {
    for (const cell of cells) if (cell.request.lensId === lensId) return cell.chosen;
    return choose(null, reticle, doc);
  };

  // A region mounting or leaving under a still lens changes what it shows.
  let unwatch: (() => void) | null = null;
  const watch = () => {
    if (cells.size > 0 || listening > 0)
      unwatch ??= regions.subscribe(() => {
        for (const cell of cells) place(cell);
        reoffered.emit();
        told.emit();
      });
    else {
      unwatch?.();
      unwatch = null;
    }
  };

  const source: Omit<LensSource<C>, 'produces' | 'capture'> & Remeasurable = {
    kind,
    remeasure() {
      let changed = false;
      for (const cell of cells) changed = place(cell) || changed;
      // What lies under a still reticle may have moved, which only a new capture shows: a Difference view or Pixel grid
      // captures with no cell attached, so a pixels kind tells its subscribers every time.
      if (changed || kind !== 'live') told.emit();
    },
    label: (request) => shownFor(request)?.label(request) ?? '',
    status(): LensSourceStatus {
      if (fallback?.status() === true) return true;
      return regions.all().some((r) => r.sources[kind]?.status() === true)
        ? true
        : noRegionOffers(kind);
    },
    subscribe(listener) {
      let offs: (() => void)[] = [];
      const rewatch = () => {
        for (const off of offs) off();
        const offered = regions.all().flatMap((r) => r.sources[kind] ?? []);
        offs = [...new Set([...offered, ...(fallback ? [fallback] : [])])].map((s) =>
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
    },
    sample: (client, through, doc) => {
      const at = doc ?? through?.doc;
      const shown = through ? shownFor({ ...through, doc: at }) : choose(null, client, at);
      return shown?.sample?.(client, through, at) ?? null;
    },
    attach(slot, request) {
      const cell: RoutedCell<C> = { slot, request, chosen: null, handle: null };
      cells.add(cell);
      try {
        place(cell);
      } catch (error) {
        // The caller gets no handle to detach, so nothing of this cell may stay behind.
        cells.delete(cell);
        watch();
        throw error;
      }
      watch();
      return {
        update(next) {
          // A detached handle is done: a late update attaches nothing.
          if (!cells.has(cell)) return;
          cell.request = next;
          if (place(cell)) told.emit();
        },
        detach() {
          if (!cells.delete(cell)) return;
          cell.handle?.detach();
          cell.handle = null;
          cell.chosen = null;
          watch();
        },
      };
    },
  };
  if (kind === 'live') return { ...source, produces: 'dom' };
  return {
    ...source,
    produces: 'pixels',
    async capture(request): Promise<LensCapture | { reason: string }> {
      // A capture carries its own reticle, which may be ahead of the cell's last update: route at that point.
      let slot: HTMLElement | null = null;
      for (const cell of cells) if (cell.request.lensId === request.lensId) slot = cell.slot;
      const shown = choose(slot, request.reticle, request.doc);
      if (!shown) return { reason: noRegionOffers(kind) };
      return shown.capture ? shown.capture(request) : { reason: NO_CAPTURE };
    },
  };
}

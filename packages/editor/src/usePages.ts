import {
  ActionDisabledReason, HOME_VIEW, addPage, adjacentPage, fitViewToPage, hiddenSourcesTakenWith, movePage, nextPageId, pageInView,
  pageNodeOf, pagesOf, placedPagesOf, reachesLocked, removePage, renamePage, resizePage, useLatest, usePlacedPages, type NodeId, type PlacedPage,
  type Scene, type View,
} from '@weasel-js/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PAPER, paperSize } from './paper';
import type { PageSize } from './paperLayer';
import { sendView, useSettledPage, type Paging, type ViewSink } from './usePageSettle';

/** What {@link usePages} takes beyond the view. */
export interface UsePagesOptions {
  /** How the view moves through the pages; `'single'` settles it onto one page (`usePageSettle`). */
  paging?: Paging;
  /** What fitting the view to a page leaves around it, in screen pixels. Default 24. */
  padding?: number;
  /** The smallest scale a fit to a page may zoom out to, `fitViewToBounds`' default (0.1) if unset. Lower it for a page
   *  wider than ten views, and give `usePageFit` the same one. */
  minScale?: number;
  /** The size `add` gives the first page of a scene without any. Default the {@link DEFAULT_PAPER}, portrait. */
  firstPage?: PageSize;
}

/** Where {@link DocPages.add} puts a new page: its index in the page list, and the size of the page it
 *  follows, absent when the scene has no page to copy. */
export interface PagePlace {
  index: number;
  size?: PageSize;
}

/** What {@link DocPages.add} takes. */
export interface AddPageOptions {
  /** Adds the page at `place` and answers its id, in place of a blank page. */
  make?(place: PagePlace): string;
}

/** A document's pages, which one the view is on, and what can be done to them. */
export interface DocPages {
  placed: readonly PlacedPage[];
  /** The page the view shows most of, or `null` between pages. */
  current: string | null;
  /** The page explicitly visited while its view holds, else the current or last visible page, else the first. */
  shown: PlacedPage | null;
  goTo(id: string): void;
  /** Go to the page after the one the view is on or was last on (`1`), or the one before it (`-1`). A view never
   *  yet on a page is before the first: either way goes to the first page. */
  step(by: 1 | -1): void;
  /** Add a page after the one the view is on or was last on, the same size, and go to it; after the last page
   *  while the view has never been on one. A scene without pages gets its first, and with it the page run
   *  that makes it paged. */
  add(options?: AddPageOptions): void;
  /** Delete a page, what is on it, what derives from that, and the sources an effect among them hid, as one undo
   *  entry. Does nothing where {@link DocPages.removable} says no. */
  remove(id: string): void;
  /** Whether page `id` can be deleted: `NotApplicable` for the last page or one the scene does not have, `Locked`
   *  while the delete would take a locked node, as Delete is (ruled 2026-11-09). A Delete Page command's `enabled`. */
  removable(id: string): true | ActionDisabledReason;
  move(id: string, index: number): void;
  rename(id: string, name: string): void;
  resize(id: string, size: PageSize): void;
}

type AnyScene = Scene<unknown, string, unknown>;

/** What deleting page `id` takes: the page node, and the sources an effect going with it hid, wherever they are.
 *  `null` for the last page, or one the scene does not have. */
function pageRemoval(scene: AnyScene, id: string): { page: NodeId; taken: NodeId[] } | null {
  const page = pageNodeOf(scene, id);
  if (page === null || (pagesOf(scene)?.pages.length ?? 0) <= 1) return null;
  return { page, taken: hiddenSourcesTakenWith(scene, [page]) };
}

/** {@link DocPages.removable} for what {@link pageRemoval} found. */
function removalAllowed(scene: AnyScene, removal: ReturnType<typeof pageRemoval>): true | ActionDisabledReason {
  if (removal === null) return ActionDisabledReason.NotApplicable;
  return reachesLocked(scene, [removal.page, ...removal.taken]) ? ActionDisabledReason.Locked : true;
}

type Dimensions = { width: number; height: number };

type Visit = { id: string; from: View; to: View | null; deferred?: boolean };

function sameView(a: View, b: View): boolean {
  return a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;
}

function measured(dims: Dimensions): boolean {
  return dims.width > 0 && dims.height > 0;
}

function usePageVisit(
  placed: readonly PlacedPage[], view: View, dims: Dimensions, setView: ViewSink,
  fit: { padding: number; minScale?: number | undefined }, current: string | null,
) {
  const [visit, setVisit] = useState<Visit | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const latest = useLatest({ view, dims, setView, fit });
  const show = useCallback((page: PlacedPage | null | undefined) => {
    if (!page) return;
    const { view: from, dims, setView, fit } = latest.current;
    const to = measured(dims) ? fitViewToPage(page, dims, from, fit) ?? HOME_VIEW : null;
    setVisit({ id: page.id, from, to });
    setLast(page.id);
    if (to) sendView(setView, to);
  }, [latest]);

  const chosen = visit ? placed.find((page) => page.id === visit.id) : undefined;
  if (visit && chosen && visit.to === null && measured(dims)) {
    const to = fitViewToPage(chosen, dims, view, fit) ?? HOME_VIEW;
    setVisit({ id: chosen.id, from: view, to, deferred: true });
  }
  const atTarget = visit?.to != null && sameView(view, visit.to);
  const active = chosen && visit && (visit.to === null || atTarget || sameView(view, visit.from));
  if (visit && !active) setVisit(null);
  if (!active && current !== null && current !== last) setLast(current);

  const deferred = active && visit.deferred ? visit.to : null;
  useEffect(() => {
    if (deferred) sendView(latest.current.setView, deferred);
  }, [deferred, latest]);

  const held = active ? chosen : placed.find((page) => page.id === (current ?? last));
  return { held, shown: held ?? placed[0] ?? null, show, preferred: atTarget ? chosen : undefined };
}

/**
 * A scene's pages, read from its page nodes, with the view following them. Each edit is one of
 * core's page edits, so it moves what is on a page with it, in one undo entry. `setView` may be a view dep with
 * `animate`, and then going to a page and `'single'` paging's settle animate.
 */
export function usePages<TData, TLayer extends string, TPose>(
  sceneIn: Scene<TData, TLayer, TPose>,
  view: View,
  dims: { width: number; height: number },
  setView: ViewSink,
  options: UsePagesOptions = {},
): DocPages {
  const padding = options.padding ?? 24;
  const { minScale } = options;
  const { width: firstWidth, height: firstHeight } = options.firstPage ?? paperSize(DEFAULT_PAPER);
  const scene = sceneIn as unknown as AnyScene;
  const placed = usePlacedPages(scene);
  const current = measured(dims) ? pageInView(placed, view, dims)?.id ?? null : null;
  const { held, shown, show, preferred } = usePageVisit(placed, view, dims, setView, { padding, minScale }, current);
  const latest = useLatest({ held });
  const result = useMemo<DocPages>(() => {
    const goTo = (id: string) => show(placedPagesOf(scene).find((p) => p.id === id));
    return {
      placed,
      current,
      shown,
      goTo,
      step: (by) => {
        const all = placedPagesOf(scene);
        const from = latest.current.held;
        show(from ? adjacentPage(all, from.id, by) : all[0]);
      },
      add(options) {
        const pages = pagesOf(scene)?.pages ?? [];
        const at = pages.findIndex((p) => p.id === latest.current.held?.id);
        const like = pages[at] ?? pages[pages.length - 1];
        const place: PagePlace = { index: at < 0 ? pages.length : at + 1 };
        if (like) place.size = { width: like.width, height: like.height };
        const make = options?.make ?? (({ index, size }: PagePlace) => {
          const id = nextPageId(pages);
          addPage(scene, { id, ...(size ?? { width: firstWidth, height: firstHeight }) }, { index });
          return id;
        });
        goTo(make(place));
      },
      remove(id) {
        const removal = pageRemoval(scene, id);
        if (removal === null || removalAllowed(scene, removal) !== true) return;
        scene.batch('Delete page', () => {
          removePage(scene, id);
          const left = removal.taken.filter((n) => scene.get(n) !== undefined);
          if (left.length > 0) scene.removeMany(left);
        });
      },
      removable: (id) => removalAllowed(scene, pageRemoval(scene, id)),
      move: (id, index) => movePage(scene, id, index),
      rename: (id, name) => renamePage(scene, id, name),
      resize: (id, size) => resizePage(scene, id, size),
    };
  }, [scene, placed, current, shown, show, latest, firstWidth, firstHeight]);
  useSettledPage(result, view, dims, setView, { paging: options.paging ?? 'continuous', padding, minScale }, preferred);
  return result;
}

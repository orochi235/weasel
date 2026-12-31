import {
  addPage, hiddenSourcesTakenWith, movePage, nextPageId, nodeGates, pageNodeOf, pagesOf, placedPagesOf, reachesLocked,
  removePage, renamePage, resizePage, usePlacedPages, type PlacedPage, type Scene,
} from '@weasel-js/core';
import { ActionDisabledReason, type NodeId } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_PAPER, paperSize } from './paper';
import type { PageSize } from './paperLayer';
import { useSettledPage, type Paging, type ViewSink } from './usePageSettle';
import { usePageVisit } from './usePageVisit';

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
  /** Delegate explicit page visits to a host that keeps the page fitted. */
  fitPage?: (id: string) => void;
  /** Whether to shift the view when its page moves. Default true. */
  followPage?: boolean;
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
  /** Placed pages whose nodes are visible, in layout order. */
  visible: readonly PlacedPage[];
  /** The page the view shows most of, or `null` between pages. */
  current: string | null;
  /** The page explicitly visited while its view holds, else the current or last visible page, else the first. Once
   *  that page is deleted with no other in view, the page that took its place, or the last one. */
  shown: PlacedPage | null;
  goTo(id: string): void;
  /** Go to the page after the one the view is on or was last on, as `shown` has it (`1`), or the one before it (`-1`). A view never
   *  yet on a page is before the first: either way goes to the first page. A hidden page is passed over, and with no
   *  page shown past it in that direction, the view stays where it is. */
  step(by: 1 | -1): void;
  /** Add a page after the one the view is on or was last on, as `shown` has it, the same size, and go to it; after the last page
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

/** The placed pages that draw paper, including inherited visibility gates. */
export function visiblePagesOf<D, L extends string, P>(
  scene: Scene<D, L, P>, placed: readonly PlacedPage[] = placedPagesOf(scene),
): readonly PlacedPage[] {
  const gates = nodeGates(scene);
  const visible = placed.filter((page) => {
    const node = pageNodeOf(scene, page.id);
    return node === null || !gates.hidden(node);
  });
  return visible.length === placed.length ? placed : visible;
}

function visibleReader(scene: AnyScene, placed: readonly PlacedPage[]): () => readonly PlacedPage[] {
  let version = -1;
  let visible = placed;
  return () => {
    const nextVersion = scene.getVersion();
    if (version !== nextVersion) {
      version = nextVersion;
      const next = visiblePagesOf(scene, placed);
      if (next.length !== visible.length || next.some((page, i) => page !== visible[i])) visible = next;
    }
    return visible;
  };
}

function useVisiblePages(scene: AnyScene, placed: readonly PlacedPage[]): readonly PlacedPage[] {
  const read = useMemo(() => visibleReader(scene, placed), [scene, placed]);
  return useSyncExternalStore(scene.subscribe, read, read);
}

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

/**
 * A scene's pages, read from its page nodes, with the view following them. Each edit is one of
 * core's page edits, so it moves what is on a page with it, in one undo entry. A page the view is on keeps its place on
 * screen when an edit, an undo, or a redo lays the pages out again, the view moving with it. `setView` may be a view dep with
 * `animate`, and then going to a page and `'single'` paging's settle animate.
 */
export function usePages<TData, TLayer extends string, TPose>(
  sceneIn: Scene<TData, TLayer, TPose>,
  given: View,
  dims: { width: number; height: number },
  setView: ViewSink,
  options: UsePagesOptions = {},
): DocPages {
  const padding = options.padding ?? 24;
  const { minScale, fitPage, followPage = true } = options;
  const { width: firstWidth, height: firstHeight } = options.firstPage ?? paperSize(DEFAULT_PAPER);
  const scene = sceneIn as unknown as AnyScene;
  const placed = usePlacedPages(scene);
  const visible = useVisiblePages(scene, placed);
  const { view, current, held, shown, show, preferred, traveling } = usePageVisit(placed, visible, given, dims, setView, { padding, minScale, fitPage, followPage });
  const latest = useLatest({ held });
  const result = useMemo<DocPages>(() => {
    const goTo = (id: string) => show(placedPagesOf(scene).find((p) => p.id === id));
    return {
      placed,
      visible,
      current,
      shown,
      goTo,
      step: (by) => {
        const all = placedPagesOf(scene);
        const from = latest.current.held;
        const visible = visiblePagesOf(scene, all);
        const at = from ? all.findIndex((page) => page.id === from.id) : -1;
        if (at < 0) show(visible[0]);
        else if (by === 1) show(visible.find((page) => page.index > at));
        else {
          for (let i = visible.length - 1; i >= 0; i--) {
            const page = visible[i]!;
            if (page.index < at) {
              show(page);
              break;
            }
          }
        }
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
  }, [scene, placed, visible, current, shown, show, latest, firstWidth, firstHeight]);
  useSettledPage(result, view, dims, setView, { paging: options.paging ?? 'continuous', padding, minScale }, preferred, traveling);
  return result;
}

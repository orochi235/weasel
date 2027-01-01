import { adjacentPage, type PlacedPage } from 'core/pages/pages';
import { fitViewToPage, pageInView } from 'core/pages/fitViewToPage';
import type { FitViewToBoundsOptions, ViewportDims } from 'core/viewport/fitViewToBounds';
import type { ViewAnimationOptions } from 'core/viewport/useViewAnimation';
import type { View } from 'core/viewport/view';
import type { ViewApi } from 'interactions/actions/depTypes/depSchema';

/**
 * Where a step goes: `by` places along the page order from the page in view
 * (`1` is the next slide), `end` the first or the last page, and `to` a page by
 * its id or its index. A `to` of `'first'` or `'last'` names the page with that
 * id where there is one, and the end otherwise.
 */
export type PageRequest =
  | { readonly by: number }
  | { readonly end: 'first' | 'last' }
  | { readonly to: string | number };

const presentationOwners = new WeakMap<object, object>();

/** @internal */
export function registerPresentationOwner(adapter: object, owner: object): void {
  presentationOwners.set(adapter, owner);
}

const canvasWriters = new WeakMap<PresentationCanvas, () => boolean>();

/** @internal */
export function registerPresentationCanvas(canvas: PresentationCanvas, writable: () => boolean): void {
  canvasWriters.set(canvas, writable);
}

/** What a presentation moves: the view, read and written, and the size it is seen at. */
export interface PresentationCamera {
  get(): View;
  /** Whether the camera can accept a presentation step. Defaults to true. */
  canShow?(): boolean;
  /** The viewport in CSS px; `null` before it can be measured. */
  dims(): ViewportDims | null;
  /** Show `to`, gliding there when `animate` is given and the camera can glide. */
  show(to: View, animate: ViewAnimationOptions | null): void;
  /** Where a glide in flight is heading, so a second press steps on from there. */
  target?(): View | null;
}

/** How a presentation fits a page and moves between them. */
export interface PresentationStepOptions {
  /** Step past the last page to the first, and back. Default `false`. */
  wrap?: boolean;
  /** Glide between pages: `true` with the kit's timing, an object to tune it, `false` to cut. Default `true`. */
  animate?: boolean | ViewAnimationOptions;
  /** How a page fills the viewport, as `fitViewToBounds` takes it: `padding`, `mode`, the scale clamp. */
  fit?: FitViewToBoundsOptions;
}

/** The page `request` names, `null` when it names none or there are no pages. */
export function requestedPage(
  pages: readonly PlacedPage[],
  current: PlacedPage | null,
  request: PageRequest,
  wrap = false,
): PlacedPage | null {
  if ('by' in request) return adjacentPage(pages, current?.id ?? null, request.by, { wrap });
  if ('end' in request) return endPage(pages, request.end);
  const { to } = request;
  if (typeof to === 'number') return pages[to] ?? null;
  return pages.find((p) => p.id === to) ?? (to === 'first' || to === 'last' ? endPage(pages, to) : null);
}

function endPage(pages: readonly PlacedPage[], end: 'first' | 'last'): PlacedPage | null {
  return (end === 'first' ? pages[0] : pages.at(-1)) ?? null;
}

/**
 * The page the camera shows, or is gliding to: the one whose fit under `fit` is that view already, so a step goes
 * on from the page the last step fitted, else the one most of the view covers, so a pan or zoom since is stepped
 * on from where it left the view.
 */
export function pageShown(
  pages: readonly PlacedPage[],
  camera: PresentationCamera,
  fit?: FitViewToBoundsOptions,
): PlacedPage | null {
  const dims = camera.dims();
  if (dims === null) return null;
  const view = navigationView(camera);
  const preferredId = arrivedAt.get(ownerOf(camera));
  const preferred = preferredId === undefined ? undefined : pages.find((page) => page.id === preferredId);
  // Arrival order breaks ties in the live view or glide target.
  const ranked = preferred === undefined ? pages : [preferred, ...pages.filter((page) => page !== preferred)];
  return ranked.find((p) => sameView(fitViewToPage(p, dims, view, fit), view)) ?? pageInView(ranked, view, dims);
}

const cameraOwners = new WeakMap<PresentationCamera, object>();
const arrivedAt = new WeakMap<object, string>();

function ownerOf(camera: PresentationCamera): object {
  const adapter = cameraOwners.get(camera) ?? camera;
  return presentationOwners.get(adapter) ?? adapter;
}

function ownedCamera(owner: object, camera: PresentationCamera): PresentationCamera {
  cameraOwners.set(camera, owner);
  return camera;
}

function navigationView(camera: PresentationCamera): View {
  return camera.target?.() ?? camera.get();
}

/** Whether `a` is `b` up to float rounding: the same scale, and a position within a millionth of a screen px. */
function sameView(a: View | null, b: View): boolean {
  if (a === null) return false;
  const close = (p: number, q: number, scale: number) => Math.abs((p - q) * scale) <= 1e-6;
  const sameScale = (p: number, q: number) => Math.abs(p - q) <= 1e-9 * Math.max(Math.abs(p), Math.abs(q));
  return sameScale(a.scale.x, b.scale.x) && sameScale(a.scale.y, b.scale.y)
    && close(a.x, b.x, b.scale.x) && close(a.y, b.y, b.scale.y);
}

/** The page {@link stepPresentation} would move `camera` to, `null` where it would move nothing: no page named, or
 *  one `fit` cannot fit, such as a page with no extent. */
export function stepTarget(
  camera: PresentationCamera,
  pages: readonly PlacedPage[],
  request: PageRequest,
  wrap = false,
  fit?: FitViewToBoundsOptions,
): PlacedPage | null {
  if (camera.canShow?.() === false) return null;
  const dims = camera.dims();
  if (dims === null) return null;
  const page = requestedPage(pages, pageShown(pages, camera, fit), request, wrap);
  return page !== null && fitViewToPage(page, dims, navigationView(camera), fit) !== null ? page : null;
}

/**
 * Move `camera` to the page `request` names, fitted whole, and return that
 * page; `null`, and nothing moves, when there is no such page or the viewport
 * cannot be measured.
 */
export function stepPresentation(
  camera: PresentationCamera,
  pages: readonly PlacedPage[],
  request: PageRequest,
  options: PresentationStepOptions = {},
): PlacedPage | null {
  const dims = camera.dims();
  const page = stepTarget(camera, pages, request, options.wrap, options.fit);
  if (dims === null || page === null) return null;
  const view = fitViewToPage(page, dims, navigationView(camera), options.fit);
  if (view === null) return null;
  const { animate = true } = options;
  arrivedAt.set(ownerOf(camera), page.id);
  camera.show(view, animate === false ? null : animate === true ? {} : animate);
  return page;
}

/** `size` as viewport dims, `null` with no area: an unmounted or unlaid-out canvas measures zero. */
function measured(size: { width: number; height: number } | null): ViewportDims | null {
  return size !== null && size.width > 0 && size.height > 0 ? { width: size.width, height: size.height } : null;
}

/** The `view` dep as a {@link PresentationCamera}: it glides where the dep implements `animate`. */
export function viewCamera(view: ViewApi): PresentationCamera {
  return ownedCamera(view, {
    get: () => view.get(),
    canShow: () => view.canSet?.() ?? true,
    dims: () => measured(view.hostSize?.() ?? null),
    show: (to, animate) => {
      if (animate !== null && view.animate) view.animate(to, animate);
      else view.set(to);
    },
    target: () => view.animationTarget?.() ?? null,
  });
}

/** What {@link createCanvasCamera} reads off a canvas handle; `SceneCanvasApi` has every member. */
export interface PresentationCanvas {
  getView(): View;
  getSurfaceRect(): { width: number; height: number };
  setView(next: View): void;
  animateView(to: View, opts?: ViewAnimationOptions): void;
  /** Where the canvas's glide in flight is heading, whoever started it; `null` when none is. */
  viewAnimationTarget(): View | null;
}

/** A `<SceneCanvas>` handle as a {@link PresentationCamera}, for a host stepping pages from outside the canvas:
 *  a presentation runtime seeking to a step. */
export function createCanvasCamera(canvas: PresentationCanvas): PresentationCamera {
  return ownedCamera(canvas, {
    get: () => canvas.getView(),
    canShow: () => canvasWriters.get(canvas)?.() ?? true,
    dims: () => measured(canvas.getSurfaceRect()),
    show: (to, animate) => {
      if (animate === null) canvas.setView(to);
      else canvas.animateView(to, animate);
    },
    target: () => canvas.viewAnimationTarget(),
  });
}

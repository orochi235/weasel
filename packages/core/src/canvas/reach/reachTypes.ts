/**
 * The shapes a reach tree is built from and asked with. Nothing here is 2D:
 * a box is `[min…, max…]` in the tree's dimension.
 */
import type { HalfSpace } from '@weasel-js/geom/nd';
import type { SceneTouches } from 'core/scene/store/sceneTouches';

/** What a box holds: nothing, a finite box, or everything (a node nothing can bound). */
export type BoxKind = 0 | 1 | 2;
/** A box holding nothing: nothing it stands for paints. */
export const BOX_NONE: BoxKind = 0;
/** A finite box, read from its `[min…, max…]` coordinates. */
export const BOX_SOME: BoxKind = 1;
/** A box holding everything: a node nothing can bound, so no query ever prunes it. */
export const BOX_ALL: BoxKind = 2;

/** A ray from `origin` along `dir`, out to `tMax` in units of `dir`. A reader may shorten `tMax` as it finds
 *  nearer hits; the tree reads it at each test. */
export interface ReachRay { readonly origin: ArrayLike<number>; readonly dir: ArrayLike<number>; tMax: number }

/** Where a query looks: a box, the inside of every half-space (a frustum, a screen rect seen in 3D), or a ray. */
export type ReachRegion =
  | { readonly box: ArrayLike<number> }
  | { readonly planes: readonly HalfSpace[] }
  | { readonly ray: ReachRay };

/**
 * A question to a reach tree. Each node carries tag bits (the render index's
 * are its layer's), and a node meets the query when one of its bits is in
 * `wanted` and its box meets that bit's region; a wanted bit with no region
 * meets everywhere.
 */
export interface ReachQuery {
  readonly wanted: number;
  readonly regions: readonly (ReachRegion | undefined)[];
}

/** Where a container paints its children again: the image of a box under one copy, written at `out[outAt…]`.
 *  Answering `BOX_ALL` says no finite box holds it; `BOX_NONE` omits the image. No answer or
 *  `BOX_SOME` means the image is written to `out`. */
export type BoxImage = (src: Float64Array, at: number, out: Float64Array, outAt: number) => BoxKind | void;

/** The tree a reach tree indexes, and the box each of its nodes owns. */
export interface ReachSource {
  readonly dim: number;
  /** The scene's touched-ids feed, which the tree updates from. */
  changesSince(token?: number): SceneTouches;
  /** Children in sibling order; `null` is the roots. */
  childrenOf(id: string | null): readonly string[];
  /** The parent of a node in the scene (`null` for a root), `undefined` for one not in it. */
  parentOf(id: string): string | null | undefined;
  /** Write the node's own box at `out[at…]` and say what it holds. */
  ownBox(id: string, out: Float64Array, at: number): BoxKind;
  tagsOf(id: string): number;
  /** The copies a container paints its children in, or null for none. `childTags` are the tags its descendants
   *  carry, for a source whose copies of some of them no finite box holds. */
  imagesOf?(id: string, childTags?: number): readonly BoxImage[] | null;
  /** The tree no longer holds `id`, or with `null` any node: it is building from the whole scene or forgetting every
   *  box. A source keeping a table per node beside the tree drops its entries here. */
  dropped?(id: string | null): void;
}

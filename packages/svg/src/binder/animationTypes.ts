/** What a parse records about the elements its clip animates, for a binder to lower sampled values against. */
import type { Affine, Path } from '@weasel-js/geom';
import type { SvgStroke } from '../types';

/** A shape element a clip animates, as the document wrote it. */
export interface AnimatedShape {
  /** Its tag, lowercased. */
  tag: string;
  /** Its geometry attributes, lengths in user units: `r`, `cx`, `points`, `d` and the rest its tag takes. */
  geometry: Readonly<Record<string, number | string>>;
  /** The matrix its geometry was lowered through: every transform above it, and its own unless that became a rotation. */
  matrix: Affine;
  /** Set where its `fill-rule` is `evenodd`, which a path lowered from its geometry takes. */
  evenodd?: true;
}

/** For each paint property a clip animates, the element a node takes it from, and the value it
 *  takes there: what moves the node when that element's `fill`, `stroke`, their opacity, or a stroke length moves.
 *  For `fill-opacity` and `stroke-opacity`, `alpha` is the opacity the node's paint has apart from it, its color's own;
 *  for `fill` and `stroke`, it is that color's own alpha, which the import folded into the paint's opacity. For `stroke`
 *  and a stroke length, `scale` is how much the parse scaled the node's lengths, where the node is a shape's, and for its
 *  dashes and their offset, `dashScale` is what the shape's `pathLength` scaled them by besides, 0 where it leaves the
 *  stroke solid. For a
 *  `stroke` the node paints `none`, `latent` is the stroke it would draw in a color, lengths scaled as its own are,
 *  which the animation gives it. */
export type SvgAnimatedFrom = Partial<Record<SvgAnimatedPaint, { id: string; value: number; alpha?: number; scale?: number; dashScale?: number; latent?: SvgLatentStroke }>>;

/** A stroke's lengths and shape without its paint: what an animated `stroke` takes where `none` leaves it no stroke. */
export type SvgLatentStroke = Pick<SvgStroke, 'width' | 'cap' | 'join' | 'dash' | 'dashOffset' | 'miterLimit'>;

/** The paint properties `SvgAnimatedFrom` follows. */
export type SvgAnimatedPaint = 'fill' | 'stroke' | 'fill-opacity' | 'stroke-opacity' | 'stroke-width' | 'stroke-dasharray' | 'stroke-dashoffset';

/** An element whose `transform` a clip animates. Its drafts are lowered through `above × own`. */
export interface AnimatedTransform {
  /** Every transform above the element. */
  above: Affine;
  /** Its own transform at rest: where a CSS animation moves it, what CSS sets over the attribute, else the attribute's. */
  own: Affine;
  /** Where set, `own` is where the element's motion (`<id>.transform.motion`) stands at rest, so a motion replaces it.
   *  Else a motion moves the element with `own` inside it, as an `<animateMotion>` does. */
  moved?: boolean;
  /**
   * For a shape whose own transform is singular, such as `scale(0)`, its geometry lowered through `above` alone:
   * its draft holds the collapsed shape, and a sample moves this one instead, since `own` has no inverse.
   */
  unbaked?: Path;
  /**
   * Its `<animateTransform>`s the clip carries, one entry each in document order: an `additive="sum"`
   * one composes onto what comes before it, the element's own transform first, and any other
   * replaces it. The `n`th entry of a type moves under `<type>.<n>`, the first under `<type>`.
   * Without a stack, the types shown compose with each other and replace `own`.
   */
  stack?: { type: string; sum: boolean }[];
}

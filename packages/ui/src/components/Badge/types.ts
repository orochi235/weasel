import type { ReactNode } from 'react';
import type { BaseSampler } from './bases/types';

/**
 * Built-in badge silhouettes. `pill` and `plain` are drawn in CSS; the rest
 * are SVG outlines, several of which, `square` among them, route through the
 * compose pipeline (a base shape plus perimeter effects).
 */
export type BadgeShape =
  | 'pill' | 'plain' | 'square' | 'notched' | 'perforated'
  | 'hexagon'
  | 'starburst' | 'scalloped' | 'shield' | 'ribbon' | 'beavis'
  | 'sparkler' | 'postage' | 'cloud' | 'house' | 'plaque'
  | 'crest' | 'urn' | 'coffin' | 'receipt' | 'wood' | 'quatrefoil';

/** How a badge's color is applied: outline only, filled, or a soft tinted fill. */
export type BadgeVariant = 'outline' | 'solid' | 'subtle';
/** Badge type scale and padding step. `xs` is for counts and markers set
 *  inside a dense row, on the 2xs type step. */
export type BadgeSize = 'xs' | 'sm' | 'md';

/** A corner of a badge's box, as the corner its light comes from. */
export type BadgeCorner = 'tl' | 'tr' | 'bl' | 'br';

export interface ShapeRenderProps<P = Record<string, never>> {
  variant: BadgeVariant;
  focused: boolean;
  params: P;
  /** How far perimeter patterns have crawled, in bump steps, when the badge has `crawl` enabled; never wrapped. */
  phase: number;
}

/** How far a badge's label is padded from each side of its box, in CSS px, to keep it inside the outline. */
export interface BadgeInsets { top: number; right: number; bottom: number; left: number }

export type ShapeInsets = BadgeInsets;

/** Compose-mode descriptor a ShapeModule can produce to route rendering through base + effects.
 *  Strings reference the shape's BadgeBase/BadgeEffect keys; see bases/index.ts and effects/index.ts. */
export interface ShapeComposeSpec {
  base: string;
  baseParams?: Record<string, unknown>;
  effects?: { type: string; params?: Record<string, unknown> }[];
}

export interface ShapeModule<P = Record<string, never>> {
  /** Provide a Component for legacy SVG rendering OR a compose() returning a base+effects spec. At least one is required. */
  Component?: (props: ShapeRenderProps<P>) => ReactNode;
  compose?: (params: P) => ShapeComposeSpec;
  /**
   * The outline a shape with its own `Component` draws, for a box `boxW` by `boxH` CSS px: what its focus ring is
   * offset from, in CSS px as a composed badge's is, and what its label is fitted against when it `fitsContent`.
   */
  build?: (params: P, boxW: number, boxH: number) => BaseSampler;
  /** As a base's: the outline from `build` dips inside the box by a share of it, so `insets` are the least the label is padded by. */
  fitsContent?: boolean;
  /** What the label is padded by, on a composed shape too, where the base's outline can grow it. */
  insets: ShapeInsets | ((params: P) => ShapeInsets);
  stretches: boolean;
  defaultAspect?: number;
  renderMode?: 'svg' | 'css';
  defaults?: P;
}

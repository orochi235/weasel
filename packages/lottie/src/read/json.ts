/**
 * The Lottie JSON `readLottie` reads, typed loosely: a file from anywhere, so every field is
 * optional and checked where it is read.
 */

/** A keyframe as a file writes it: its frame, its value (`s`, or the previous key's `e` in older
 *  files), its tangents toward the next key, and whether it holds until then. */
export interface RawKeyframe {
  t: number;
  s?: unknown;
  e?: unknown;
  h?: number;
  o?: { x?: number | number[]; y?: number | number[] };
  i?: { x?: number | number[]; y?: number | number[] };
  /** A position key's spatial tangents. */
  to?: number[];
  ti?: number[];
}

/** An animatable property: `k` is the value, or the keyframes where `a` is 1. `x` is an expression. */
export interface RawProp {
  a?: number;
  k?: unknown;
  x?: string;
  /** Set on a position split into `x` and `y` properties. */
  s?: boolean;
  /** A split position's axes. */
  y?: RawProp;
}

/** A transform: a layer's `ks` or a group's `tr`. */
export interface RawTransform {
  a?: RawProp;
  p?: RawProp & { x?: RawProp | string };
  s?: RawProp;
  r?: RawProp;
  rz?: RawProp;
  o?: RawProp;
  sk?: RawProp;
  sa?: RawProp;
}

/** Any shape item; `ty` says which, and its other fields are read by name where it is. A group's
 *  closing `tr` is a transform. */
export interface RawShape {
  ty: string;
  nm?: string;
  hd?: boolean;
  it?: RawShape[];
  [field: string]: unknown;
}

/** A layer of any type. */
export interface RawLayer {
  ty: number;
  ind?: number;
  nm?: string;
  parent?: number;
  ks?: RawTransform;
  ip?: number;
  op?: number;
  st?: number;
  sr?: number;
  ddd?: number;
  hd?: boolean;
  ao?: number;
  bm?: number;
  tt?: number;
  td?: number;
  hasMask?: boolean;
  masksProperties?: unknown[];
  ef?: unknown[];
  shapes?: RawShape[];
  refId?: string;
  /** A precomposition layer's size, which its content is clipped to. */
  w?: number;
  h?: number;
  tm?: RawProp;
  sc?: string;
  sw?: number;
  sh?: number;
}

/** An asset: a precomposition holds `layers`. */
export interface RawAsset {
  id: string;
  layers?: RawLayer[];
}

/** A Lottie animation as a file holds it. */
export interface RawAnimation {
  fr?: number;
  ip?: number;
  op?: number;
  w?: number;
  h?: number;
  nm?: string;
  layers?: RawLayer[];
  assets?: RawAsset[];
}

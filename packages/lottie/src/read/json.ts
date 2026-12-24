/**
 * The Lottie JSON `readLottie` reads, typed loosely: a file from anywhere, so every field is
 * optional and checked where it is read. Each interface names only the fields the import reads;
 * `vocabulary.ts` names every other one a file may hold.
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
  s?: false;
}

/** A position split by axis, each a property of its own. */
export interface RawSplitPosition {
  s: true;
  x?: RawProp;
  y?: RawProp;
}

/** A transform: a layer's `ks` or a group's `tr`. */
export interface RawTransform {
  a?: RawProp;
  p?: RawProp | RawSplitPosition;
  s?: RawProp;
  r?: RawProp;
  rz?: RawProp;
  o?: RawProp;
  sk?: RawProp;
  sa?: RawProp;
}

/** What every shape item but a closing `tr` holds. */
interface RawItem<Ty extends string> { ty: Ty; nm?: string; hd?: boolean }

export interface RawGroup extends RawItem<'gr'> { it?: RawShape[] }
export interface RawPath extends RawItem<'sh'> { ks?: RawProp }
/** `d` of 3 draws a built shape the other way round. */
export interface RawRect extends RawItem<'rc'> { d?: number; p?: RawProp; s?: RawProp; r?: RawProp }
export interface RawEllipse extends RawItem<'el'> { d?: number; p?: RawProp; s?: RawProp }
/** A star where `sy` is 1, a polygon where it is 2. */
export interface RawStar extends RawItem<'sr'> {
  d?: number; sy?: number; p?: RawProp; r?: RawProp; pt?: RawProp; or?: RawProp; ir?: RawProp; os?: RawProp; is?: RawProp;
}
export interface RawFill extends RawItem<'fl'> { c?: RawProp; o?: RawProp; r?: number }
/** One length of a dash: `n` is `d` for a dash, `g` a gap, `o` the offset. */
export interface RawDash { n: string; v: RawProp }
/** `ml2` is the miter limit as a property, which stands over `ml`. */
interface RawLine { w?: RawProp; lc?: number; lj?: number; ml?: number; ml2?: RawProp; d?: RawDash[] }
export interface RawStroke extends RawItem<'st'>, RawLine { c?: RawProp; o?: RawProp }
/** `t` is 2 for a radial gradient, `h` how far its focus is moved toward its end. */
interface RawGradient { o?: RawProp; g?: { p?: number; k?: RawProp }; s?: RawProp; e?: RawProp; h?: RawProp; t?: number }
export interface RawGradientFill extends RawItem<'gf'>, RawGradient { r?: number }
export interface RawGradientStroke extends RawItem<'gs'>, RawGradient, RawLine {}
export interface RawTrim extends RawItem<'tm'> { s?: RawProp; e?: RawProp; o?: RawProp; m?: number }
/** The transform closing a group. */
export interface RawGroupTransform extends RawTransform { ty: 'tr' }
/** An item that changes the shapes above it, which the import skips. */
export type RawModifier = RawItem<'mm' | 'rd' | 'rp' | 'pb' | 'tw' | 'zz' | 'op' | 'ms' | 'of'>;

export type RawPaint = RawFill | RawStroke | RawGradientFill | RawGradientStroke;
/** A shape built from parameters rather than a bezier. */
export type RawBuilt = RawRect | RawEllipse | RawStar;
/** The items the import reads. */
export type RawReadShape = RawGroup | RawPath | RawBuilt | RawPaint | RawTrim | RawGroupTransform;
/** A shape item, told apart by `ty`. A file may hold one of a type none of these names. */
export type RawShape = RawReadShape | RawModifier;

/** A layer of any type. */
export interface RawLayer {
  ty: number;
  ind?: number;
  nm?: string;
  parent?: number;
  /** 1 where it turns to face along its path. */
  ao?: number;
  ks?: RawTransform;
  ip?: number;
  op?: number;
  st?: number;
  sr?: number;
  hd?: boolean;
  td?: number;
  /** False where its masks are switched off; a file may leave it out. */
  hasMask?: boolean;
  masksProperties?: unknown[];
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

/** A named time, in frames: `dr` long, or a point where that is 0. */
export interface RawMarker {
  cm?: string;
  tm?: number;
  dr?: number;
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
  markers?: RawMarker[];
}

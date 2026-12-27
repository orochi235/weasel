/** The features a media query answers, each read from an {@link SvgMediaEnvironment}, and those a container query does. */

import type { SvgMediaEnvironment } from './media';

export type RangeType = 'length' | 'ratio' | 'resolution' | 'integer';
/** A feature read from an `E`. */
export type Feature<E = SvgMediaEnvironment> =
  | { readonly kind: 'range'; readonly type: RangeType; readonly get: (e: E) => number }
  | {
    readonly kind: 'discrete';
    readonly values: readonly string[];
    /** The value that is false in a boolean context, if any. */
    readonly off?: string;
    /** Whether a value matches every value listed before it too, as a gamut covers the narrower ones. */
    readonly atLeast?: true;
    readonly get: (e: E) => string;
  };

type Sized = { readonly width: number; readonly height: number };

const width: Feature<Sized> = { kind: 'range', type: 'length', get: (e) => e.width };
const height: Feature<Sized> = { kind: 'range', type: 'length', get: (e) => e.height };
const aspectRatio: Feature<Sized> = { kind: 'range', type: 'ratio', get: (e) => e.width / e.height };
const orientation: Feature<Sized> = {
  kind: 'discrete', values: ['portrait', 'landscape'], get: (e) => (e.height >= e.width ? 'portrait' : 'landscape'),
};
const hover: Feature = { kind: 'discrete', values: ['none', 'hover'], off: 'none', get: (e) => e.hover };
const dynamicRange: Feature = {
  kind: 'discrete', values: ['standard', 'high'], atLeast: true, get: (e) => e.dynamicRange ?? 'standard',
};
const pointer: Feature = { kind: 'discrete', values: ['none', 'coarse', 'fine'], off: 'none', get: (e) => e.pointer };

export const FEATURES: Readonly<Record<string, Feature>> = {
  'width': width,
  'height': height,
  'device-width': width,
  'device-height': height,
  'aspect-ratio': aspectRatio,
  'device-aspect-ratio': aspectRatio,
  'resolution': { kind: 'range', type: 'resolution', get: (e) => e.resolution },
  'color': { kind: 'range', type: 'integer', get: (e) => e.color },
  'monochrome': { kind: 'range', type: 'integer', get: (e) => e.monochrome },
  'orientation': orientation,
  'prefers-color-scheme': { kind: 'discrete', values: ['light', 'dark'], get: (e) => e.prefersColorScheme },
  'prefers-reduced-motion': {
    kind: 'discrete', values: ['no-preference', 'reduce'], off: 'no-preference', get: (e) => e.prefersReducedMotion,
  },
  'update': { kind: 'discrete', values: ['none', 'slow', 'fast'], off: 'none', get: (e) => e.update },
  'hover': hover,
  'any-hover': hover,
  'pointer': pointer,
  'any-pointer': pointer,
  'forced-colors': { kind: 'discrete', values: ['none', 'active'], off: 'none', get: (e) => e.forcedColors ?? 'none' },
  'inverted-colors': {
    kind: 'discrete', values: ['none', 'inverted'], off: 'none', get: (e) => e.invertedColors ?? 'none',
  },
  'prefers-contrast': {
    kind: 'discrete', values: ['no-preference', 'more', 'less', 'custom'], off: 'no-preference',
    get: (e) => e.prefersContrast ?? 'no-preference',
  },
  'prefers-reduced-transparency': {
    kind: 'discrete', values: ['no-preference', 'reduce'], off: 'no-preference',
    get: (e) => e.prefersReducedTransparency ?? 'no-preference',
  },
  'color-gamut': {
    kind: 'discrete', values: ['srgb', 'p3', 'rec2020'], atLeast: true, get: (e) => e.colorGamut ?? 'srgb',
  },
  'dynamic-range': dynamicRange,
  'video-dynamic-range': dynamicRange,
  // A parse runs no script.
  'scripting': { kind: 'discrete', values: ['none', 'initial-only', 'enabled'], off: 'none', get: () => 'none' },
};

/** The features of the inline axis, which every size container answers. SVG text runs horizontally, so it is the width. */
export const INLINE_FEATURES: Readonly<Record<string, Feature<Sized>>> = { 'width': width, 'inline-size': width };

/** The features a container of `container-type: size` answers. */
export const SIZE_FEATURES: Readonly<Record<string, Feature<Sized>>> = {
  ...INLINE_FEATURES, 'height': height, 'block-size': height, 'aspect-ratio': aspectRatio, 'orientation': orientation,
};

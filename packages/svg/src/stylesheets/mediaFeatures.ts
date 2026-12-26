/** The media features a media query answers, each read from an {@link SvgMediaEnvironment}. */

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

const width = (e: SvgMediaEnvironment): number => e.width;
const height = (e: SvgMediaEnvironment): number => e.height;
const aspect = (e: SvgMediaEnvironment): number => e.width / e.height;
const hover: Feature = { kind: 'discrete', values: ['none', 'hover'], off: 'none', get: (e) => e.hover };
const dynamicRange: Feature = {
  kind: 'discrete', values: ['standard', 'high'], atLeast: true, get: (e) => e.dynamicRange ?? 'standard',
};
const pointer: Feature = { kind: 'discrete', values: ['none', 'coarse', 'fine'], off: 'none', get: (e) => e.pointer };

export const FEATURES: Readonly<Record<string, Feature>> = {
  'width': { kind: 'range', type: 'length', get: width },
  'height': { kind: 'range', type: 'length', get: height },
  'device-width': { kind: 'range', type: 'length', get: width },
  'device-height': { kind: 'range', type: 'length', get: height },
  'aspect-ratio': { kind: 'range', type: 'ratio', get: aspect },
  'device-aspect-ratio': { kind: 'range', type: 'ratio', get: aspect },
  'resolution': { kind: 'range', type: 'resolution', get: (e) => e.resolution },
  'color': { kind: 'range', type: 'integer', get: (e) => e.color },
  'monochrome': { kind: 'range', type: 'integer', get: (e) => e.monochrome },
  'orientation': {
    kind: 'discrete', values: ['portrait', 'landscape'],
    get: (e) => (e.height >= e.width ? 'portrait' : 'landscape'),
  },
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

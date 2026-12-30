import { cssColorLiteral, type ColorSource } from '@weasel-js/paint';
import { useColorCss } from '@weasel-js/theme/react';
import { useId } from 'react';
import type { EffectModule } from '../bases/types';
import { finiteParams } from '../shapes/params';
import { outlineBounds } from '../composeOutline';
import { GlassStrokes } from './glassStrokes';
import { mixPercent } from './mixPercent';

/**
 * Metal — opaque cousin of the Aqua treatment, with the same sub-passes. One
 * `specularity` knob multiplies the equator brightness, gloss alpha, bezel
 * alpha, and rim alpha — so one slider moves the whole surface along a
 * matte-to-mirror axis.
 */
/** What an effect of type `metal` takes as `params`. */
export interface BadgeMetalEffectParams {
  /** Base metal color. Defaults to a neutral steel; pass e.g. `cssColorLiteral('#c8a657')` for brass. */
  /** The accent color, with its alpha ignored for the opaque metal body. */
  accent?: ColorSource;
  /** 0 = matte, 1 = mirror. Multiplies the brightness of the equator, gloss,
   *  bezel, and rim simultaneously. */
  specularity?: number;
  /** Equator Y position (viewBox units, 0..100). */
  equator?: number;
  /** Half-width of the bright equator band. Smaller = sharper specular. */
  equatorSpread?: number;
  /** How dark the upper and lower extremes are (% accent vs black, 0..100); one outside that range throws a `RangeError`. */
  topDarkness?: number;
  baseDarkness?: number;
  /** Gloss params. */
  glossExtent?: number;
  /** Per-zone alpha *baselines* — scaled by `specularity`. */
  glossAlphaTop?: number;
  bezelAlpha?: number;
  bezelWidth?: number;   // CSS px
  rimAlpha?: number;
  rimWidth?: number;     // CSS px
}

const DEFAULTS: Required<BadgeMetalEffectParams> = {
  accent: cssColorLiteral('#aab3bd'), // neutral steel
  specularity: 0.6,
  equator: 50,
  equatorSpread: 8,
  topDarkness: 55,
  baseDarkness: 35,
  glossExtent: 50,
  glossAlphaTop: 0.55,
  bezelAlpha: 0.85,
  bezelWidth: 1,
  rimAlpha: 0.35,
  rimWidth: 1,
};

const Metal: EffectModule<BadgeMetalEffectParams> = {
  Component: ({ sampler, variant, params }) => {
    const bodyGradId = useId();
    const glossGradId = useId();
    const glossClipId = useId();
    const css = useColorCss();
    if (variant !== 'solid' && variant !== 'subtle' && variant !== 'outline') return null;
    const cfg = finiteParams({ ...DEFAULTS, ...params }, DEFAULTS);
    const accent = `rgb(from ${css(cfg.accent)} r g b / 1)`;
    const region = outlineBounds(sampler);
    const spec = Math.max(0, Math.min(cfg.specularity, 1));

    const equatorLo = Math.max(0, cfg.equator - cfg.equatorSpread);
    const equatorHi = Math.min(100, cfg.equator + cfg.equatorSpread);
    // At spec=0 the equator is just the accent; at spec=1 it's almost white.
    const equatorWhiteMix = 100 - Math.round(spec * 85);
    const equatorColor = `color-mix(in srgb, ${accent} ${equatorWhiteMix}%, white)`;
    const topDarkColor = `color-mix(in srgb, ${accent} ${mixPercent(cfg.topDarkness, 'topDarkness', 'metal')}%, black)`;
    const baseDarkColor = `color-mix(in srgb, ${accent} ${mixPercent(cfg.baseDarkness, 'baseDarkness', 'metal')}%, black)`;
    // The stops either side of the peak brighten with specularity, the upper more than the
    // lower; their positions come from `equatorSpread` alone.
    const upperBrightMix = 100 - Math.round(spec * 50);
    const lowerBrightMix = 100 - Math.round(spec * 30);
    const upperBrightColor = `color-mix(in srgb, ${accent} ${upperBrightMix}%, white)`;
    const lowerBrightColor = `color-mix(in srgb, ${accent} ${lowerBrightMix}%, white)`;

    const glossAlpha = cfg.glossAlphaTop * spec;
    const bezelAlpha = cfg.bezelAlpha * spec;
    const rimAlpha = cfg.rimAlpha * spec;

    return (
      <>
        <defs>
          <linearGradient id={bodyGradId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
            <stop offset="0%" style={{ stopColor: topDarkColor }} />
            <stop offset={`${equatorLo}%`} style={{ stopColor: upperBrightColor }} />
            <stop offset={`${cfg.equator}%`} style={{ stopColor: equatorColor }} />
            <stop offset={`${equatorHi}%`} style={{ stopColor: lowerBrightColor }} />
            <stop offset="100%" style={{ stopColor: baseDarkColor }} />
          </linearGradient>
          <linearGradient id={glossGradId} gradientUnits="userSpaceOnUse" x1="0" y1={region.y} x2="0" y2={cfg.glossExtent}>
            <stop offset="0%" style={{ stopColor: 'white', stopOpacity: glossAlpha }} />
            <stop offset="100%" style={{ stopColor: 'white', stopOpacity: 0 }} />
          </linearGradient>
          <clipPath id={glossClipId}>
            <path d={sampler.bodyPath} />
          </clipPath>
        </defs>

        <path d={sampler.bodyPath} fill={`url(#${bodyGradId})`} style={{ pointerEvents: 'none' }} />

        {glossAlpha > 0 && (
          <rect
            x={region.x}
            y={region.y}
            width={region.width}
            height={Math.max(0, cfg.glossExtent - region.y)}
            fill={`url(#${glossGradId})`}
            clipPath={`url(#${glossClipId})`}
            style={{ pointerEvents: 'none' }}
          />
        )}

        <GlassStrokes
          sampler={sampler}
          bezelAlpha={bezelAlpha} bezelWidth={cfg.bezelWidth} rimAlpha={rimAlpha} rimWidth={cfg.rimWidth}
        />
      </>
    );
  },
  zone: 'foreground',
  defaults: DEFAULTS,
};

export default Metal;

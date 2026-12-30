import { useId } from 'react';
import type { EffectModule } from '../bases/types';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { finiteParams } from '../shapes/params';
import { bevelBands } from './bevelBands';

/** What an effect of type `bevel2` takes as `params`. */
export interface BadgeBevel2EffectParams {
  /** Bevel band width in CSS px. */
  bevelWidth?: number;
  /** Direction toward the light, in degrees clockwise from the top. A CSS linear
   *  gradient running from light to dark at angle A corresponds to A + 180°. */
  lightFrom?: number;
}

const DEFAULTS: Required<BadgeBevel2EffectParams> = { bevelWidth: 6, lightFrom: 315 };

// Six shade buckets from brightest to darkest, keyed by class so neighbors of one shade share a band.
const SHADE_CLASSES = [
  'badge-bevel-light',         // brightest (normal points straight at light)
  'badge-bevel-medium-light',
  'badge-bevel-medium-light',
  'badge-bevel-medium-dark',
  'badge-bevel-medium-dark',
  'badge-bevel-dark',          // darkest (normal points away from light)
];

function lightDirFor(angleDeg: unknown): { lx: number; ly: number } {
  if (typeof angleDeg !== 'number' || !Number.isFinite(angleDeg)) {
    throw new RangeError(`a bevel2 effect's lightFrom must be a finite angle in degrees, not ${String(angleDeg)}`);
  }
  // Compass convention (0° = up, clockwise). Returns the unit vector pointing
  // outward from the badge toward the light source.
  const rad = angleDeg * DEG_TO_RAD;
  return { lx: Math.sin(rad), ly: -Math.cos(rad) };
}

const Bevel2: EffectModule<BadgeBevel2EffectParams> = {
  Component: ({ sampler, boxW, boxH, variant, params }) => {
    const clipId = useId();
    if (variant !== 'solid' && variant !== 'subtle') return null;
    const cfg = finiteParams({ ...DEFAULTS, ...params }, DEFAULTS, ['lightFrom']);
    const { lx, ly } = lightDirFor(cfg.lightFrom);
    // (lx, ly) points toward the light, so a face whose outward normal aligns with it is brightest.
    const bucketFor = (nx: number, ny: number) => {
      const alignment = Math.round((nx * lx + ny * ly) * 1e9) / 1e9;
      const t = Math.max(0, Math.min((1 - alignment) / 2, 0.9999));
      return SHADE_CLASSES[Math.floor(t * SHADE_CLASSES.length)];
    };
    const bands = bevelBands(sampler, boxW, boxH, cfg.bevelWidth, bucketFor);

    return (
      <>
        <defs>
          <clipPath id={clipId}>
            <path d={sampler.bodyPath} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {bands.map((band, i) => (
            <path key={i} className={band.key} d={band.d} />
          ))}
        </g>
      </>
    );
  },
  zone: 'foreground',
  defaults: DEFAULTS,
};

export default Bevel2;

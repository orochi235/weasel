import { useId } from 'react';
import type { EffectModule } from '../bases/types';
import { finiteParams } from '../shapes/params';
import type { BadgeCorner } from '../types';
import { outlineRegion } from '../composeOutline';
import { lightCorner } from './lightCorner';

/** What an effect of type `sheen` takes as `params`. */
export interface BadgeSheenEffectParams {
  lightFrom?: BadgeCorner;
  /** Peak gradient opacity (0..1). */
  intensity?: number;
}

const DEFAULTS: Required<BadgeSheenEffectParams> = { lightFrom: 'tl', intensity: 0.22 };
/** The opacity the gradient keeps across the face's middle, never past its peak. */
const MID_OPACITY = 0.04;

// Gradient runs from the shadow corner (0%) to the lit corner (100%).
const FACE_COORDS: Record<BadgeCorner, { x1: string; y1: string; x2: string; y2: string }> = {
  tl: { x1: '100%', y1: '100%', x2: '0%', y2: '0%' },
  tr: { x1: '0%', y1: '100%', x2: '100%', y2: '0%' },
  bl: { x1: '100%', y1: '0%', x2: '0%', y2: '100%' },
  br: { x1: '0%', y1: '0%', x2: '100%', y2: '100%' },
};

const Sheen: EffectModule<BadgeSheenEffectParams> = {
  Component: ({ sampler, variant, params }) => {
    const gradId = useId();
    const clipId = useId();
    if (variant !== 'solid' && variant !== 'subtle') return null;
    const cfg = finiteParams({ ...DEFAULTS, ...params }, DEFAULTS);
    const peak = Math.max(0, Math.min(cfg.intensity, 1));
    const mid = Math.min(MID_OPACITY, peak);
    const region = outlineRegion(sampler, 0);
    return (
      <>
        <defs>
          <clipPath id={clipId}>
            <path d={sampler.bodyPath} />
          </clipPath>
          <linearGradient id={gradId} {...FACE_COORDS[lightCorner(cfg.lightFrom, 'sheen')]}>
            <stop offset="0%"   stopColor="black" stopOpacity={peak} />
            <stop offset="45%"  stopColor="black" stopOpacity={mid} />
            <stop offset="58%"  stopColor="white" stopOpacity={mid} />
            <stop offset="100%" stopColor="white" stopOpacity={peak} />
          </linearGradient>
        </defs>
        <rect clipPath={`url(#${clipId})`} {...region} fill={`url(#${gradId})`} style={{ pointerEvents: 'none' }} />
      </>
    );
  },
  zone: 'foreground',
  defaults: DEFAULTS,
};

export default Sheen;

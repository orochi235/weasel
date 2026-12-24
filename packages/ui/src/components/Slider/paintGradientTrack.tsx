import type { ReactNode, CSSProperties } from 'react';
import type { TrackCtx } from './';
import { GradientCurve } from './paintGradientCurve';
import { sampledCssStops } from '@weasel-js/paint';
import { withDefaults } from '../Badge/shapes/params';

/**
 * Options for {@link paintGradientTrack}.
 *
 * `gradient` maps a normalized position along the slider's value span (0 to
 * 1) to a CSS color; `samples` is how many stops the resulting
 * linear-gradient uses. The ramp is laid on the same span as the thumbs, so a
 * thumb at 0.3 sits over `gradient(0.3)`; any track beyond the span takes the
 * end colors. `breaks` are further fractions sampled where the ramp jumps or
 * turns between samples, such as a gradient's stops; each is read from both
 * sides, so two stops at one place draw a hard edge.
 * `activeRange`, given in the slider's own value units and its ends in either order, keeps that span at
 * full strength and dims + hatches the rest.
 */
export type GradientTrackOptions = {
  gradient: (t: number) => string;
  samples?: number;
  breaks?: readonly number[];
  activeRange?: [number, number];
  hatch?: {
    angleDeg?: number;
    stripe?: number;
    gap?: number;
    dim?: number;
  };
};

const DEFAULT_HATCH = { angleDeg: 135, stripe: 2, gap: 4, dim: 75 };

/**
 * Builds a `Slider` `renderTrack` function that paints the track as a
 * sampled color gradient, optionally dimming and hatching the portions
 * outside an active range.
 *
 * Along a shape it strokes the band along it with the same ramp, dimming and
 * hatching.
 */
export function paintGradientTrack(opts: GradientTrackOptions): (ctx: TrackCtx) => ReactNode {
  const { gradient, samples = 16, breaks, activeRange } = opts;
  const h = withDefaults(DEFAULT_HATCH, opts.hatch);

  return (ctx: TrackCtx) => {
    // Its ends in either order: two free thumbs passed as the range swap places once one is dragged past the other.
    const ends = activeRange ? activeRange.map((v) => ctx.valueToFraction(v)) : [0, 1];
    const [low, high] = [Math.min(ends[0]!, ends[1]!), Math.max(ends[0]!, ends[1]!)];
    if (ctx.along) {
      return <GradientCurve ctx={ctx} gradient={gradient} samples={samples} breaks={breaks} active={[low, high]} hatch={h} />;
    }
    // Laid from the span's start: its right end under 'rtl'.
    const rtl = ctx.shape.direction === 'rtl';
    const [start, end] = rtl ? ['right', 'left'] : ['left', 'right'];
    const fromLeft = ctx.fractionToPosition;
    const fromRight = (f: number) => `calc(100% - ${fromLeft(f)})`;
    const [fromStart, fromEnd] = rtl ? [fromRight, fromLeft] : [fromLeft, fromRight];
    const baseGradient = `linear-gradient(to ${end}, ${sampledCssStops(gradient, samples, fromStart, breaks)})`;

    const layers: string[] = [];
    if (activeRange) {
      const stripe = `repeating-linear-gradient(${h.angleDeg}deg, transparent 0 ${h.stripe}px, var(--wzl-surface) ${h.stripe}px ${h.stripe + h.gap}px)`;
      const dimColor = `color-mix(in srgb, var(--wzl-surface) ${h.dim}%, transparent)`;
      const dimOverlay = `linear-gradient(${dimColor}, ${dimColor})`;

      if (low > 0) {
        const wL = fromStart(low);
        layers.push(`${dimOverlay} ${start} 0 / ${wL} 100% no-repeat`);
        layers.push(`${stripe} ${start} 0 / ${wL} 100% no-repeat`);
      }
      if (high < 1) {
        const wR = fromEnd(high);
        layers.push(`${dimOverlay} ${end} 0 / ${wR} 100% no-repeat`);
        layers.push(`${stripe} ${end} 0 / ${wR} 100% no-repeat`);
      }
    }
    layers.push(baseGradient);

    const style: CSSProperties = {
      position: 'absolute',
      inset: 0,
      background: layers.join(', '),
    };
    return <div style={style} />;
  };
}

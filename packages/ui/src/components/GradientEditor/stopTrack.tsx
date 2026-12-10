import { useId, type ReactElement, type ReactNode } from 'react';
import { trackShapeD } from '@weasel-js/geom';
import { sampleGradientStops, type ColorSpace, type GradStop } from '@weasel-js/paint';
import type { TrackCtx } from '../Slider';
import { paintGradientTrack } from '../Slider/paintGradientTrack';
import s from './stopTrack.module.css';

/** Edge of one checker repeat where the theme's `--wzl-checker-size` cannot be read as pixels. */
const CHECKER_PX = 8;

/** Sizes a checker tile to the theme's `--wzl-checker-size`, which a pattern's attributes cannot take as a `var()`. */
function sizeToTheme(pattern: SVGPatternElement | null): void {
  if (!pattern) return;
  const px = Number.parseFloat(getComputedStyle(pattern).getPropertyValue('--wzl-checker-size'));
  const size = String(Number.isFinite(px) && px > 0 ? px : CHECKER_PX);
  pattern.setAttribute('width', size);
  pattern.setAttribute('height', size);
}

/** The checker stroked along a curved track's band, so it shows only under the ramp, not across the box around it. */
function CheckerBand({ d }: { d: string }): ReactElement {
  const id = useId();
  return (
    <svg className={s.curve} aria-hidden="true">
      <defs>
        {/* Two squares by two, as the straight track's checker lays them. */}
        <pattern id={id} ref={sizeToTheme} patternUnits="userSpaceOnUse" viewBox="0 0 2 2">
          <rect className={s.squareB} width={2} height={2} />
          <rect className={s.squareA} x={1} width={1} height={1} />
          <rect className={s.squareA} y={1} width={1} height={1} />
        </pattern>
      </defs>
      <path className={s.band} d={d} stroke={`url(#${id})`} data-checker="" />
    </svg>
  );
}

/** The track under the handles: the gradient over the checker, sampled at every stop so a hard edge stays one. */
export function stopTrack(stops: readonly GradStop[], space: ColorSpace): (ctx: TrackCtx) => ReactNode {
  const paintTrack = paintGradientTrack({
    gradient: (t) => sampleGradientStops(stops, t, space),
    // The track lerps between samples in sRGB whatever the gradient does,
    // so a hue arc needs more of them to not read as a straight line.
    samples: space === 'rgb' ? 32 : 64,
    breaks: stops.map((stop) => stop.offset),
  });
  return (ctx) => (
    <>
      {ctx.along ? <CheckerBand d={trackShapeD(ctx.shape.shape)} /> : <div className={s.checker} data-checker="" />}
      {paintTrack(ctx)}
    </>
  );
}

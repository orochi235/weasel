import { useId, type ReactElement, type ReactNode } from 'react';
import { trackShapeD } from '@weasel-js/geom';
import { sampleGradientStops, type ColorSpace, type GradStop } from '@weasel-js/paint';
import type { TrackCtx } from '../Slider';
import { paintGradientTrack } from '../Slider/paintGradientTrack';
import s from './stopTrack.module.css';

/** The checker stroked along a curved track's band, so it shows only under the ramp, not across the box around it. */
function CheckerBand({ d }: { d: string }): ReactElement {
  const id = useId();
  return (
    <>
      <svg className={s.curve} aria-hidden="true">
        <defs>
          <mask id={id} x="0%" y="0%" width="100%" height="100%" maskUnits="objectBoundingBox">
            <path className={s.band} d={d} data-checker="" />
          </mask>
        </defs>
      </svg>
      <div className={s.checker} style={{ maskImage: `url("#${id}")` }} aria-hidden="true" />
    </>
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

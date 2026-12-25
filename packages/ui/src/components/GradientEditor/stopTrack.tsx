import { useId, type ReactElement, type ReactNode } from 'react';
import { trackShapeD } from '@weasel-js/geom';
import { colorSampler, rampBlend, rampBreaks, rgbaToHex, type ColorRamp } from '@weasel-js/paint';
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

/** The track under the handles: the ramp over the checker, sampled wherever it jumps or turns so a hard edge stays one. */
export function stopTrack(ramp: ColorRamp): (ctx: TrackCtx) => ReactNode {
  const at = colorSampler(ramp);
  const paintTrack = paintGradientTrack({
    gradient: (t) => rgbaToHex(at(t)),
    // The track lerps between samples in sRGB whatever the gradient does,
    // so a hue arc needs more of them to not read as a straight line.
    samples: rampBlend(ramp).space === 'rgb' ? 32 : 64,
    breaks: rampBreaks(ramp.stops),
  });
  return (ctx) => (
    <>
      {ctx.along ? <CheckerBand d={trackShapeD(ctx.shape.shape)} /> : <div className={s.checker} data-checker="" />}
      {paintTrack(ctx)}
    </>
  );
}

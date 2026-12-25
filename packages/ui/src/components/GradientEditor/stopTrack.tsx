import { useId, type ReactElement, type ReactNode } from 'react';
import { trackShapeD } from '@weasel-js/geom';
import { colorSampler, hexBlend, plainSamples, rgbaToHex, type ColorRamp } from '@weasel-js/paint';
import type { TrackCtx } from '../Slider';
import { paintGradientTrack } from '../Slider/paintGradientTrack';
import s from './stopTrack.module.css';
import { readableRamp } from './stopColors';

/** The checker stroked along a curved track's band, so it shows only under the ramp, not across the box around it.
 *  The band overflows the box by up to its thickness, as the ramp stroked over it does, so the checker is painted by
 *  a box that thickness larger on every side, and the path moved by as much to stay where the ramp is. */
function CheckerBand({ d }: { d: string }): ReactElement {
  const id = useId();
  return (
    <>
      <svg className={s.curve} aria-hidden="true">
        <defs>
          <mask id={id} x="0%" y="0%" width="100%" height="100%" maskUnits="objectBoundingBox">
            <g className={s.bandShift}>
              <path className={s.band} d={d} data-checker="" />
            </g>
          </mask>
        </defs>
      </svg>
      <div className={s.bandChecker} style={{ maskImage: `url("#${id}")` }} aria-hidden="true" />
    </>
  );
}

/** The track under the handles: the ramp over the checker, sampled wherever the track's own sRGB blend would stray from
 *  it, and from both sides of each place, so a hard edge stays one. A stop color it cannot read is drawn black. */
export function stopTrack(drawn: ColorRamp): (ctx: TrackCtx) => ReactNode {
  const ramp = readableRamp(drawn);
  const at = colorSampler(ramp);
  const paintTrack = paintGradientTrack({
    gradient: (t) => rgbaToHex(at(t)),
    samples: 1,
    breaks: plainSamples(ramp, hexBlend('rgb')).map(({ t }) => t),
  });
  return (ctx) => (
    <>
      {ctx.along ? <CheckerBand d={trackShapeD(ctx.shape.shape)} /> : <div className={s.checker} data-checker="" />}
      {paintTrack(ctx)}
    </>
  );
}

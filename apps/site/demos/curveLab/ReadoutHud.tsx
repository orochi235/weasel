import { useMemo } from 'react';
import type { CurveRepresentation, SharedAnchor } from '@weasel-js/geom/curves';
import num from '@weasel-js/theme/numeric.module.css';

const SAMPLES = 128;

function measure(rep: CurveRepresentation, anchors: SharedAnchor[]) {
  let maxCurvature = 0;
  let sumSquares = 0;
  let length = 0;
  const source = rep.prepare(anchors);
  let prev = source.pointAt(0);
  // The same points, ends included, that the inflections overlay reads.
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const p = source.pointAt(t);
    length += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
    const k = Math.abs(source.curvatureAt(t));
    maxCurvature = Math.max(maxCurvature, k);
    sumSquares += k * k;
  }
  return { maxCurvature, rmsCurvature: Math.sqrt(sumSquares / (SAMPLES + 1)), length };
}

export function ReadoutHud({ rep, anchors }: { rep: CurveRepresentation; anchors: SharedAnchor[] }) {
  const stats = useMemo(() => measure(rep, anchors), [rep, anchors]);
  return (
    <div className={`curve-lab-readout ${num.numeric}`}>
      <span>segments</span><span>{rep.segmentCount(anchors)}</span>
      <span>max |κ|</span><span>{stats.maxCurvature.toFixed(4)}</span>
      <span>rms κ</span><span>{stats.rmsCurvature.toFixed(4)}</span>
      <span>length</span><span>{stats.length.toFixed(1)}</span>
    </div>
  );
}

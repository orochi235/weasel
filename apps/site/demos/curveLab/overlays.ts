import type { DrawCommand } from '@weasel-js/core/renderer';
import type { RenderLayer } from '@weasel-js/core';
import { circlePath, combTeeth, linePath, polylineFromPoints, rectPath, viewWorldToScreen } from '@weasel-js/geom';
import type { CurveRepresentation, SharedAnchor } from '@weasel-js/geom/curves';

export function createAnchorsLayer(getAnchors: () => SharedAnchor[]): RenderLayer<unknown> {
  return {
    id: 'curve-lab-anchors',
    label: 'Anchors',
    space: 'screen',
    draw: (_data, view) => getAnchors().map((a): DrawCommand => {
      const { x, y } = viewWorldToScreen(view, a);
      return {
        kind: 'path',
        path: rectPath(x - 4, y - 4, 8, 8),
        fill: { paint: { color: '#ffffff' } },
        stroke: { paint: { color: '#3478f6' }, width: 1 },
      };
    }),
  };
}

export function createCurvatureCombLayer(
  rep: CurveRepresentation,
  getAnchors: () => SharedAnchor[],
  scale = 600,
): RenderLayer<unknown> {
  const paint = { color: 'rgba(255, 120, 80, 0.6)' };
  return {
    id: `curve-lab-comb-${rep.kind}`,
    label: 'Curvature comb',
    space: 'screen',
    draw: (_data, view) => {
      const teeth = combTeeth(rep.prepare(getAnchors()), { scale, samplesPerSegment: 65 })
        .map((tooth) => ({ root: viewWorldToScreen(view, tooth), tip: viewWorldToScreen(view, { x: tooth.tipX, y: tooth.tipY }) }));
      return [
        ...teeth.map(({ root, tip }): DrawCommand => ({ kind: 'path', path: linePath(root, tip), stroke: { paint, width: 1 } })),
        { kind: 'path', path: polylineFromPoints(teeth.map((tooth) => tooth.tip)), stroke: { paint, width: 1.5 } },
      ];
    },
  };
}

export function createInflectionsLayer(
  rep: CurveRepresentation,
  getAnchors: () => SharedAnchor[],
): RenderLayer<unknown> {
  const SAMPLES = 128;
  return {
    id: `curve-lab-inflections-${rep.kind}`,
    label: 'Inflections + extrema',
    space: 'screen',
    draw: (_data, view) => {
      const source = rep.prepare(getAnchors());
      const ts = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
      const ks = ts.map((t) => source.curvatureAt(t));
      const pts = ts.map((t) => viewWorldToScreen(view, source.pointAt(t)));
      const out: DrawCommand[] = [];
      // Compared across zero samples, so a sign change landing on one is still seen.
      let lastSign = Math.sign(ks[0]);
      for (let i = 1; i < ks.length; i++) {
        const sign = Math.sign(ks[i]);
        if (sign !== 0 && lastSign !== 0 && sign !== lastSign) {
          const p = pts[ks[i - 1] === 0 ? i - 1 : i];
          out.push({ kind: 'path', path: circlePath(p.x, p.y, 5), stroke: { paint: { color: '#ffaa00' }, width: 1.5 } });
        }
        if (sign !== 0) lastSign = sign;
        if (i > 1 && Math.abs(ks[i - 1]) > Math.abs(ks[i]) && Math.abs(ks[i - 1]) > Math.abs(ks[i - 2])) {
          const p = pts[i - 1];
          out.push({ kind: 'path', path: rectPath(p.x - 3, p.y - 3, 6, 6), fill: { paint: { color: '#ffaa00' } } });
        }
      }
      return out;
    },
  };
}

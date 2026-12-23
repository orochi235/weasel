import { lengthAtCurve, pathLengthTable, pointAtLength, type Affine, type Path } from '@weasel-js/geom';
import { polylineAtCurve } from '@weasel-js/geom/tessellate';
import { trimSpan, type ClipRibbon } from '@weasel-js/stroke';
import type { StrokeTrim } from '@weasel-js/paint';

export interface CutBand {
  x: number;
  y: number;
  reach: number;
  drift: number;
  outlines: number[];
}

function chordAt(points: readonly number[], distance: number) {
  let remaining = distance;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const x = points[i], y = points[i + 1];
    const dx = points[i + 2] - x, dy = points[i + 3] - y;
    const length = Math.hypot(dx, dy);
    if (length > 0 && remaining <= length) {
      const t = Math.max(0, remaining) / length;
      return { x: x + dx * t, y: y + dy * t, dx, dy };
    }
    remaining -= length;
  }
  return undefined;
}

type Cap = ClipRibbon['style']['cap'];

function outline(x: number, y: number, angle: number, half: number, cap: Cap): number[] {
  const local: [number, number][] = [[0, -half]];
  if (cap === 'square') local.push([half, -half], [half, half]);
  if (cap === 'round') {
    for (let i = 1; i < 18; i++) {
      const a = Math.PI * (i / 18 - 0.5);
      local.push([half * Math.cos(a), half * Math.sin(a)]);
    }
  }
  local.push([0, half]);
  const c = Math.cos(angle), s = Math.sin(angle);
  const points = local.map(([u, v]) => [x + c * u - s * v, y + s * u + c * v]);
  return points.slice(1).flatMap((point, i) => [...points[i], ...point]);
}

/** Screen-space end bands for the uniform-width, open curved strokes in the comparison. */
export function trimCutBands(path: Path, trim: StrokeTrim, ribbon: ClipRibbon, view: Affine): CutBand[] {
  const span = trimSpan(path, trim);
  if (!span) return [];
  const table = pathLengthTable(path);
  const [a, b, c, d, e, f] = view;
  const project = (x: number, y: number) => [a * x + c * y, b * x + d * y] as const;
  const half = ribbon.style.width * Math.sqrt(Math.abs(a * d - b * c)) / 2;
  const cap = ribbon.style.cap;
  const reach = half * (cap === 'square' ? Math.SQRT2 : 1);
  return [span.from, span.to].flatMap((at, end) => {
    const length = lengthAtCurve(table, at);
    if (length <= table.runStart[at.run] || length >= table.runStart[at.run + 1]) return [];
    const polyline = ribbon.subpaths[at.run]?.polyline;
    if (!polyline || polyline.closed) return [];
    const place = polylineAtCurve(polyline, at.segment, at.t, table.runs[at.run]);
    const chord = chordAt(polyline.points, place.length);
    if (!chord) return [];

    const { tangent: [tx, ty] } = pointAtLength(table, length);
    const [ux, uy] = project(tx, ty), [vx, vy] = project(chord.dx, chord.dy);
    const curveAngle = Math.atan2(uy, ux), chordAngle = Math.atan2(vy, vx);
    const [x, y] = project(place.x, place.y), [cx, cy] = project(chord.x, chord.y);
    const drift = Math.hypot(x - cx, y - cy) + reach * Math.abs(Math.sin(curveAngle - chordAngle));
    const flip = end === 0 ? Math.PI : 0;
    return [{
      x: x + e, y: y + f, reach, drift,
      outlines: [
        ...outline(x + e, y + f, curveAngle + flip, half, cap),
        ...outline(cx + e, cy + f, chordAngle + flip, half, cap),
      ],
    }];
  });
}

import type { ControlPoint } from '../../CurveEditor';

export type CurvePoints = readonly ControlPoint[];

interface Sample {
  flat: number[];
  points: CurvePoints;
  byX: ReadonlyMap<number, ControlPoint>;
}

const sample = (flat: number[], points: CurvePoints): Sample =>
  ({ flat, points, byX: new Map(points.map((point) => [point.x, point])) });

/** Keeps the identities of unchanged points when an owner copies a flat preview or changes what surrounds it. */
export function createCurveFieldPoints() {
  let held: Sample | undefined;
  let offered: Sample | undefined;
  let proposed: { flat: number[]; points: CurvePoints } | undefined;
  return {
    read(flat: number[]): CurvePoints {
      if (flat === held?.flat) return held.points;
      if (flat === offered?.flat) return offered.points;
      if (flat === proposed?.flat) return proposed.points;
      const points: ControlPoint[] = [];
      for (let i = 0; i + 1 < flat.length; i += 2) {
        const x = flat[i]!, y = flat[i + 1]!;
        const write = offered?.byX.get(x);
        const prior = held?.byX.get(x);
        points.push(write?.y === y ? write : prior?.y === y ? prior : { x, y });
      }
      return points;
    },
    keep(flat: number[], points: CurvePoints): void {
      if (held?.flat !== flat) held = offered?.flat === flat ? offered : sample(flat, points);
    },
    write(points: CurvePoints): number[] {
      const flat = new Array<number>(points.length * 2);
      points.forEach(({ x, y }, i) => {
        flat[i * 2] = x;
        flat[i * 2 + 1] = y;
      });
      proposed = { flat, points };
      return flat;
    },
    sent(flat: number[]): CurvePoints | undefined {
      if (proposed?.flat !== flat) return undefined;
      offered = sample(flat, proposed.points);
      return offered.points;
    },
  };
}

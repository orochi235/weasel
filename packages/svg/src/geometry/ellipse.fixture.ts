/** The ellipse a radial gradient draws, to compare two however each is stated. Test-only. */
import { expect } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { multiply, transformPoint, type Affine } from '@weasel-js/geom';

export type Radial = Extract<Paint, { kind: 'radial-gradient' }>;

/** The center and shape, `r² · M Mᵀ`, of what `paint` draws through `frame`, `M` being `frame` over its `transform`. */
export function ellipse(frame: Affine, { center, radius, transform: t = [1, 0, 0, 1] }: Radial): number[] {
  const [a, b, c, d] = multiply(frame, [t[0], t[1], t[2], t[3], 0, 0]);
  const r2 = radius * radius;
  return [...transformPoint(frame, center.x, center.y), r2 * (a * a + c * c), r2 * (a * b + c * d), r2 * (b * b + d * d)];
}

export function expectEllipse(got: number[], want: number[]): void {
  const size = (i: number): number => Math.max(1, i < 2 ? Math.abs(want[i]!) : Math.max(Math.abs(want[2]!), Math.abs(want[4]!)));
  got.forEach((v, i) => expect(v / size(i)).toBeCloseTo(want[i]! / size(i), 5));
}

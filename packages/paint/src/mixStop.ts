import { mixColor } from './mix';
import { lerp } from './scalar';

type Rgba = readonly [number, number, number, number];

export function mixStop(a: Rgba, b: Rgba, t: number, from: number, to: number): Rgba {
  const opacity = lerp(from, to, t);
  const mixed = mixColor([a[0], a[1], a[2], a[3] * from], [b[0], b[1], b[2], b[3] * to], t);
  if (opacity !== 0) mixed[3] /= opacity;
  return mixed;
}

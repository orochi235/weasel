/** The residual remaining after coordinate rounding and the geometric acceptance tolerance. */
export class Excess {
  constructor(readonly tolerance: number, readonly slack: ReadonlyMap<number, Float64Array>) {}

  at(raw: Float64Array, at: number, rows: number, index: number) {
    const slack = this.slack.get(index);
    const a = raw[at], b = rows === 2 ? raw[at + 1] : 0;
    const clip = (v: number, k: number) => Math.sign(v) * Math.max(0, Math.abs(v) - (slack?.[k] ?? 0));
    const x = clip(a, 0), y = clip(b, 1);
    const length = Math.hypot(x, y);
    const factor = length > this.tolerance ? 1 - this.tolerance / length : 0;
    const radial = factor > 0 ? this.tolerance / length : 0;
    const nx = factor > 0 ? x / length : 0;
    const ny = factor > 0 ? y / length : 0;
    return {
      x: x * factor, y: y * factor,
      xx: x === 0 ? 0 : factor + radial * nx * nx,
      xy: y === 0 ? 0 : radial * nx * ny,
      yx: x === 0 ? 0 : radial * nx * ny,
      yy: y === 0 ? 0 : factor + radial * ny * ny,
    };
  }
}

import { hexBlend, plainSamples, rampBlend, rgbaToHex, sampleColorRamp, tryParseColor, type ColorRamp, type GradStop } from '@weasel-js/paint';

export function meshRampEdgeColor(ramp: ColorRamp, placed: readonly GradStop[], offset: number): string {
  const after = placed.findIndex((stop) => stop.offset > offset);
  if (after === 0) return placed[0].color;
  if (after < 0) return placed[placed.length - 1].color;
  const left = placed[after - 1];
  const right = placed[after];
  if (!tryParseColor(left.color) || !tryParseColor(right.color)) {
    return offset - left.offset <= right.offset - offset ? left.color : right.color;
  }
  return sampleColorRamp({ ...ramp, stops: [left, right] }, offset);
}

export function meshRampInteriorStops(ramp: ColorRamp, placed: readonly GradStop[]): GradStop[] {
  const { space, hue } = rampBlend(ramp);
  if (space === 'rgb' || hue === 'longer') return [];
  const samples: GradStop[] = [];
  for (let i = 1; i < placed.length; i++) {
    const from = placed[i - 1];
    const to = placed[i];
    if (from.offset >= 0 && to.offset <= 1) continue;
    const lo = Math.max(0, from.offset);
    const hi = Math.min(1, to.offset);
    if (lo >= hi || to.ease !== undefined || !tryParseColor(from.color) || !tryParseColor(to.color)) continue;
    const span = plainSamples({ stops: [from, to], interpolate: space }, hexBlend(space), [lo, hi], 1);
    for (const { t, after } of span.slice(1, -1)) samples.push({ offset: t, color: rgbaToHex(after) });
  }
  return samples;
}

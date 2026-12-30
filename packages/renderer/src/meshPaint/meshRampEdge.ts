import { sampleColorRamp, tryParseColor, type ColorRamp, type GradStop } from '@weasel-js/paint';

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

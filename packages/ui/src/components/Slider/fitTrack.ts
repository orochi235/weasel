import { clamp } from '@weasel-js/geom';

export interface TrackEdges {
  left: number;
  right: number;
}

/** The closest position to the anchor that keeps as much of the box over the track as possible. */
export function fitTrack(centered: number, width: number, { left, right }: TrackEdges): number {
  const end = right - width;
  return clamp(centered, Math.min(left, end), Math.max(left, end));
}

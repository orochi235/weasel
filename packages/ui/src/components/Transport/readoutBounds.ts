import { useState } from 'react';

/** The most readings a readout's sizer keeps, oldest dropped first. */
const KEPT = 64;

/** Where the sizer samples a reading between `start` and the end: every tenth of the duration. */
const SPREAD = 10;

/** The readings a readout over `[start, start + duration]` sizes its cell from: `read` at the start and, for finite timelines, at the end and a spread
 *  of points between, since a custom reading need not be widest at an end. Readings seen while mounted are kept, so
 *  the cell only grows. */
export function useReadoutBounds(read: (playhead: number) => string, start: number, duration: number): readonly string[] {
  const samples = [read(start)];
  if (Number.isFinite(duration)) {
    samples.push(read(start + duration));
    for (let i = 1; i < SPREAD; i++) samples.push(read(start + (duration * i) / SPREAD));
  }
  const [kept, setKept] = useState<readonly string[]>([]);
  const bounds = [...new Set([...kept, ...samples])].slice(-KEPT);
  const grew = bounds.length !== kept.length || bounds.some((text, i) => text !== kept[i]);
  if (grew) setKept(bounds);
  return bounds;
}

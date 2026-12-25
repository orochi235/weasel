import type { SharedAnchor } from '@weasel-js/geom/curves';

export interface CurvePreset {
  id: string;
  label: string;
  description: string;
  anchors: SharedAnchor[];
  /** The last anchor is the first's seam: it stands on it, and the first's one handle moves both. */
  closed?: boolean;
}

export const CURVE_PRESETS: readonly CurvePreset[] = [
  {
    id: 'smooth-s',
    label: 'Smooth S-curve',
    description: 'Four smooth anchors whose curve bends one way, then the other — the baseline; all four representations look similar here.',
    anchors: [
      { x: 60, y: 220 },
      { x: 160, y: 80 },
      { x: 240, y: 280 },
      { x: 340, y: 140 },
    ],
  },
  {
    id: 'sharp-corner',
    label: 'Sharp corner',
    description: 'Five anchors, one tagged corner. Spiro pins the corner; Bezier smooths through it.',
    anchors: [
      { x: 40, y: 200 },
      { x: 120, y: 200 },
      { x: 200, y: 60, spiroType: 'corner' },
      { x: 280, y: 200 },
      { x: 360, y: 200 },
    ],
  },
  {
    id: 'near-circle',
    label: 'Near-circle (4 anchors at cardinals)',
    description: 'Four anchors on a circle, left open. None of these representations draws a circle exactly, so this shows how far each strays; cubic NURBS passes through only the end anchors.',
    anchors: [
      { x: 200, y: 60 },
      { x: 340, y: 200 },
      { x: 200, y: 340 },
      { x: 60, y: 200 },
    ],
  },
  {
    id: 'closed-loop',
    label: 'Closed loop (heart-ish)',
    closed: true,
    description: 'The last anchor stands on the first, so each representation runs back into its start along its own last segment, with a corner at the seam. Dragging the seam moves both.',
    anchors: [
      { x: 200, y: 80 },
      { x: 340, y: 160 },
      { x: 280, y: 300 },
      { x: 200, y: 360 },
      { x: 120, y: 300 },
      { x: 60, y: 160 },
      { x: 200, y: 80 },
    ],
  },
  {
    id: 'mixed',
    label: 'Mixed: corner + smooth + weighted',
    description: 'Sampler — every rep\'s discriminators do something visible.',
    anchors: [
      { x: 60, y: 200, spiroType: 'corner' },
      { x: 180, y: 80, weight: 2 },
      { x: 300, y: 200, spiroType: 'right' },
      { x: 380, y: 320, weight: 0.5 },
    ],
  },
];

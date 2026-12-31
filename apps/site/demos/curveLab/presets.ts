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
    description: 'A curve that bends one way, then the other. The shapes are close, and the combs are not.',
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
    description: 'The top anchor is tagged as a corner. Spiro turns sharply there; the Bezier curves know nothing of the tag and round it.',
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
    label: 'Near-circle',
    description: 'Anchors on a circle, left open. None of these representations draws a circle exactly, so this shows how far each strays.',
    anchors: [
      { x: 200, y: 60 },
      { x: 340, y: 200 },
      { x: 200, y: 340 },
      { x: 60, y: 200 },
    ],
  },
  {
    id: 'closed-loop',
    label: 'Closed loop',
    closed: true,
    description: 'The last anchor stands on the first, and each curve meets itself there in a corner. Dragging the seam moves both ends.',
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
    label: 'Corners and weights',
    description: 'Spiro reads the anchor types and NURBS the weights, pulled harder toward the heavy anchor. The Bezier curves ignore both.',
    anchors: [
      { x: 60, y: 200, spiroType: 'corner' },
      { x: 180, y: 80, weight: 2 },
      { x: 300, y: 200, spiroType: 'right' },
      { x: 380, y: 320, weight: 0.5 },
    ],
  },
];

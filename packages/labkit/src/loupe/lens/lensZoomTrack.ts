import { ellipseShape, lineShape, type TrackShape } from '@weasel-js/geom';
import type { AlongArc } from '@weasel-js/ui/components/Along';
import type { LoupeShape } from '../lite/types';

/** The rim's zoom runs across the bottom, through 6 o'clock, clear of 3 and 9. */
const START = 252;
const END = 108;
/** Px from the body's edge to the zoom's centerline: past the rim, with room for the stop labels outside the band. */
export const ZOOM_INSET = 24;
/** Px from a square body's sides to its straight zoom's ends: nearer than {@link ZOOM_INSET}, since its corners take
 *  no labels, so that seven stop labels across a 160px body stand apart. */
const LINE_SIDE_INSET = 16;

/** The track a body's zoom lies along: an arc on a round body, an ellipse on a stretched one, straight on a square. */
export type ZoomTrack =
  | { kind: 'arc'; arc: AlongArc }
  | { kind: 'ellipse' | 'line'; shape: (box: { width: number; height: number }) => TrackShape };

/** `inset` on a body whose shorter side is `side`, cut to a quarter of that side on a small body so its track keeps
 *  half the body's length and its stops stay apart. */
const insetFor = (inset: number, side: number): number => Math.min(inset, side / 4);

const arcOf = (size: { width: number; height: number }): ZoomTrack => ({
  kind: 'arc',
  arc: {
    start: START,
    end: END,
    direction: 'ccw',
    inset: insetFor(ZOOM_INSET, Math.min(size.width, size.height)),
  },
});
const ELLIPSE: ZoomTrack = {
  kind: 'ellipse',
  shape: ({ width, height }) => {
    const inset = insetFor(ZOOM_INSET, Math.min(width, height));
    return ellipseShape({
      center: { x: width / 2, y: height / 2 },
      radiusX: Math.max(0, width / 2 - inset),
      radiusY: Math.max(0, height / 2 - inset),
      start: START,
      end: END,
      direction: 'ccw',
    });
  },
};
const LINE: ZoomTrack = {
  kind: 'line',
  shape: ({ width, height }) => {
    const side = insetFor(LINE_SIDE_INSET, width);
    const y = height - insetFor(ZOOM_INSET, height);
    return lineShape({ x: side, y }, { x: width - side, y });
  },
};

/** The zoom track for a body of `shape` drawn `size` px; a round body under half a px out of true is a circle. */
export function zoomTrackOf(shape: LoupeShape, size: { width: number; height: number }): ZoomTrack {
  if (shape === 'square') return LINE;
  return Math.abs(size.width - size.height) < 0.5 ? arcOf(size) : ELLIPSE;
}

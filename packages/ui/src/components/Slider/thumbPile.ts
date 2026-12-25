import { clamp } from '@weasel-js/geom';
import { pxProperty } from './sliderGeometry';
import type { SliderPress } from './sliderDrags';
import type { Thumb } from './types';
import { layoutBox } from './useBoxes';

/** A thumb's width where no stylesheet applies, as `Slider.module.css` defaults it. */
const UNSTYLED_WIDTH = 14;

/** How far along the track thumb `el` takes a press, in px: its box and the slop past either side. */
function hitWidth(el: HTMLElement): number {
  return (layoutBox(el).width || UNSTYLED_WIDTH) + 2 * (pxProperty(getComputedStyle(el), '--wzl-slider-thumb-slop') ?? 0);
}

/**
 * The thumb a pointer at `to` picks, having landed on thumb `index`. Thumbs at one place on the track, to the pixel, all
 * lie under the topmost, so its hit area is shared evenly among them, in list order along the track. On a ring, 0 and 1
 * are one place: a pile there gives the side before the seam to the thumbs at 1 and the side after it to those at 0, the
 * way each can move.
 */
export function thumbInPile<T extends Thumb>(
  { props: { thumbs }, geometry, thumbAt, scale: { valueToFraction } }: Pick<SliderPress<T>, 'props' | 'geometry' | 'thumbAt' | 'scale'>,
  index: number, to: { x: number; y: number },
): number {
  const el = thumbAt(index);
  if (!el || thumbs.length < 2) return index;
  const place = valueToFraction(thumbs[index]!.value);
  const m = geometry.measure(to.x, to.y, place);
  if (!m || m.length <= 0) return index;
  const apart = (f: number) => {
    const d = Math.abs(f - place);
    return geometry.closed ? Math.min(d, 1 - d) : d;
  };
  const near = thumbs.flatMap((t, i) => (apart(valueToFraction(t.value)) * m.length < 0.5 ? [i] : []));
  // Across the seam, the thumbs at the 1 end come first along the track; a stable sort keeps list order within each end.
  const side = (i: number) => (geometry.closed && valueToFraction(thumbs[i]!.value) > 0.5 ? 0 : 1);
  const pile = near.some(i => side(i) === 0) && near.some(i => side(i) === 1) ? [...near].sort((a, b) => side(a) - side(b)) : near;
  const across = ((m.gRaw - place) * m.length) / hitWidth(el) + 0.5;
  return pile[clamp(Math.floor(across * pile.length), 0, pile.length - 1)] ?? index;
}

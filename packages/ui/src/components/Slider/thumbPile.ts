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
 * are one place: a pile that straddles the seam gives the side before it to the thumbs at the 1 end and the side after
 * it to those at the 0 end, the way each can move.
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
  const near = thumbs.flatMap((t, i) => (Math.abs(geometry.toward(place, valueToFraction(t.value))) * m.length < 0.5 ? [i] : []));
  // A pile straddles the seam where two of it lie more than half a turn apart as plain fractions: then the thumbs at the
  // 1 end come first along the track, and a stable sort keeps list order within each end. Elsewhere list order stands.
  const fs = near.map((i) => valueToFraction(thumbs[i]!.value));
  const straddles = geometry.closed && fs.length > 1 && Math.max(...fs) - Math.min(...fs) > 0.5;
  const side = (i: number) => (valueToFraction(thumbs[i]!.value) > 0.5 ? 0 : 1);
  const pile = straddles ? [...near].sort((a, b) => side(a) - side(b)) : near;
  const across = ((m.gRaw - place) * m.length) / hitWidth(el) + 0.5;
  return pile[clamp(Math.floor(across * pile.length), 0, pile.length - 1)] ?? index;
}

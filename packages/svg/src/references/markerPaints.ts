/**
 * A marker's own gradient or pattern, between the coordinates the canvas reads it in and a `<marker>`'s. The canvas
 * resolves one against the head at the size it is drawn: `'bounds'` units against its box, any others in place.
 */
import { boundsOfPath, type Path } from '@weasel-js/geom';
import { isPatternPaint, type Paint } from '@weasel-js/paint';
import { paintToLocalUnits, placedPaintThrough } from '@weasel-js/renderer';
import type { MarkerPaint } from '@weasel-js/stroke';
import type { Matrix } from '../types';
import { fillThroughMatrix, isPlacedInCoordinates, type BoxOf } from '../geometry/paintThroughMatrix';

const isBounds = (paint: Paint): boolean => 'units' in paint && paint.units === 'bounds';

const scaled = (paint: Paint, by: number): Paint => (by === 1 ? paint : placedPaintThrough(paint, [by, 0, 0, by, 0, 0], { scale: by }));

/** Whether `paint` has lengths of its own, which a head growing with its line leaves as they are: a gradient or
 *  pattern placed in coordinates, or a pattern anchored to the box, whose tiles keep their size. */
export const isPlacedPaint = (paint: MarkerPaint | undefined): boolean =>
  typeof paint === 'object' && (isPlacedInCoordinates(paint) || (isPatternPaint(paint) && isBounds(paint)));

/** `paint` as a def draws it on `part` of its head `whole`, one unit of the def being `at` on the canvas. */
export function paintInDef(paint: MarkerPaint, whole: Path, part: Path, at: number): MarkerPaint {
  if (typeof paint === 'string') return paint;
  if (!isBounds(paint)) return isPlacedInCoordinates(paint) ? scaled(paint, 1 / at) : paint;
  const { x, y, width, height } = boundsOfPath(whole);
  if (isPatternPaint(paint)) return scaled(paintToLocalUnits(paint, { x: x * at, y: y * at, width: width * at, height: height * at }) as Paint, 1 / at);
  // SVG paints nothing with a box-relative gradient on a box with no area.
  return part === whole && width > 0 && height > 0 ? paint : paintToLocalUnits(paint, { x, y, width, height }) as Paint;
}

/** How a marker's part reaches the head it is drawn in. */
export interface PartPlace {
  /** The part's coordinates into marker units. */
  m: Matrix;
  /** The part's box in its own coordinates. */
  box: BoxOf;
  /** Whether the part is the whole head, so that its box is the head's. */
  whole: boolean;
  /** One marker unit as the canvas draws the head. */
  unit: number;
}

/** `paint`, read off a marker's part, as the canvas reads a head's. */
export function paintOfPart(paint: MarkerPaint, { m, box, whole, unit }: PartPlace, onWarn: (m: string) => void): MarkerPaint {
  if (typeof paint === 'string' || !('units' in paint)) return paint;
  const own = isBounds(paint) && !whole ? box() : null;
  const placed = fillThroughMatrix(own ? paintToLocalUnits(paint, own) as Paint : paint, m, onWarn, box);
  return isPlacedInCoordinates(placed) ? { ...scaled(placed, unit), units: 'world' } as Paint : placed;
}

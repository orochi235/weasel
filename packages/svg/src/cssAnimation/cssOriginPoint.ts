import type { Rect } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { splitSpaces } from '../stylesheets/cssScan';
import { lengthAlong, type LengthReader } from './cssTransformList';

const X_WORDS: Readonly<Record<string, number>> = { left: 0, center: 0.5, right: 1 };
const Y_WORDS: Readonly<Record<string, number>> = { top: 0, center: 0.5, bottom: 1 };

/** One component of an origin along an extent: a keyword's or a percentage's share of it, or a length. */
function along(raw: string, words: Readonly<Record<string, number>>, extent: number | undefined, length: LengthReader): number | null {
  const share = getOwn(words, raw);
  return lengthAlong(share === undefined ? raw : `${share * 100}%`, extent, length);
}

export function originPoint(
  raw: string, box: Pick<Rect, 'width' | 'height'> | null, length: LengthReader,
): [number, number] | string {
  const parts = splitSpaces(raw.toLowerCase());
  if (parts.length > 3 || (parts[2] !== undefined && lengthAlong(parts[2], undefined, length) !== 0)) return 'a transform-origin off the plane';
  let [first, second = 'center'] = parts;
  if (first === undefined) return 'an empty transform-origin';
  // A vertical keyword first, or a horizontal one second, names the components the other way round.
  if ((Object.hasOwn(Y_WORDS, first) && first !== 'center') || (Object.hasOwn(X_WORDS, second) && second !== 'center')) [first, second] = [second, first];
  const x = along(first, X_WORDS, box?.width, length);
  const y = along(second, Y_WORDS, box?.height, length);
  if (x === null || y === null) return box ? 'a transform-origin in units the import cannot place' : 'a viewport the import cannot measure';
  return [x, y];
}

import type { Quantity } from '@weasel-js/quantity';
import type { Thumb } from './types';

/** The React key of what is drawn for the thumb at `i`: its id, or its index when it has none. */
export function thumbKey(thumb: Pick<Thumb<Quantity>, 'id'>, i: number): string {
  return thumb.id === undefined ? `thumb-${i}` : `thumb:${thumb.id}`;
}

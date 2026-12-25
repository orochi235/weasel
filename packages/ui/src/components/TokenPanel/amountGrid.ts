import { decimalPlaces } from '@weasel-js/quantity';
import { maxOf, minOf } from '@weasel-js/geom';
import { decimalRounder } from './tokenTypes';

/** Room past the outermost steps, as a factor, so an end thumb can still be dragged outward. */
const MARGIN = 1.5;

/** The amounts a scale's slider writes. */
export interface AmountGrid {
  /** A positive amount as the slider writes it. */
  round: (n: number) => number;
  /** The least amount it writes, and the least it can move a step by. */
  finest: number;
  /** The least and greatest amounts on its track: ones it writes, but for a step already below `finest`. */
  ends: readonly [number, number];
}

/** The grid for a scale's positive `amounts`, or null where its track would hold fewer than two amounts to write. */
export function amountGrid(amounts: readonly number[]): AmountGrid | null {
  const [lowest, highest] = [minOf(amounts), maxOf(amounts)];
  // Fine enough to move the smallest step by a third of itself or less, however round the amounts are now.
  const places = Math.min(4, Math.max(0, maxOf(amounts, decimalPlaces), Math.ceil(Math.log10(3 / lowest))));
  const per = 10 ** places;
  const finest = 1 / per;
  // Outward to the grid. An amount on it can land a rounding error off once multiplied, which must not cost a place.
  const outward = (n: number, to: (n: number) => number) => to(Number((n * per).toPrecision(12))) / per;
  const least = Math.min(lowest, Math.max(finest, outward(lowest / MARGIN, Math.floor)));
  const greatest = Math.max(highest, outward(highest * MARGIN, Math.ceil));
  if (greatest <= finest) return null;
  // As the fields round, not as `toFixed` rounds the binary value; cleaned first, since `2 ** at` can land a rounding
  // error below a tie.
  const toPlaces = decimalRounder(places);
  return { round: (n) => Math.max(finest, toPlaces(Number(n.toPrecision(12)))), finest, ends: [least, greatest] };
}

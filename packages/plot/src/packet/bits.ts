import type { PacketField } from './types';

/** The bits `field` covers as drawn: a fractional endpoint read as the bit it falls in, so its whole `first` and `last`
 *  bit and their `count`. Raw endpoints that run backward still give these, and are drawn as nothing. */
export function packetFieldBits(field: PacketField): { first: number; last: number; count: number } {
  const first = Math.floor(field.start), last = Math.floor(field.end);
  return { first, last, count: last - first + 1 };
}

import type { PacketField } from './types';

/** The bits `field` covers as drawn: a fractional endpoint read as the bit it falls in, so its whole `first` and `last`
 *  bit and their `count`. A range whose last whole bit precedes its first has a count of zero. */
export function packetFieldBits(field: PacketField): { first: number; last: number; count: number } {
  const first = Math.floor(field.start), last = Math.floor(field.end);
  return { first, last, count: Math.max(0, last - first + 1) };
}

/** The first free bit after a field, or its start when it occupies no bits. */
export function packetFieldEnd(field: PacketField): number {
  const { first, count } = packetFieldBits(field);
  return first + count;
}

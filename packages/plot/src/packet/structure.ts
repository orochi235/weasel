/**
 * Edits to a packet diagram's fields as a collection, each field's bits, and its options, as plain data in and out.
 * Fields stay in bit order without overlapping: a field that grows, shrinks, comes, or goes moves every field after it.
 */
import { freshName, insertAt, moveAt, removeAt, updateAt, withOptional } from '../editing/lists';
import { packetFieldBits, packetFieldEnd } from './bits';
import { PACKET_MAX_BIT, PACKET_MAX_BITS_PER_ROW } from './compile';
import type { PacketData, PacketField } from './types';

export class PacketOverflowError extends RangeError {}

function editedPacket(data: PacketData, fields: PacketField[], previous: (index: number) => PacketField | undefined): PacketData {
  fields.forEach((field, index) => {
    const end = packetFieldBits(field).last;
    if (end <= PACKET_MAX_BIT) return;
    const before = previous(index);
    if (before === undefined || end > packetFieldBits(before).last) {
      throw new PacketOverflowError(`Packet field "${field.label}" ends past bit ${PACKET_MAX_BIT}`);
    }
  });
  return { ...data, fields };
}

const width = (f: PacketField): number => packetFieldBits(f).count;

/** `fields` from index `from` on moved along by `by` bits. */
const shifted = (fields: readonly PacketField[], from: number, by: number): PacketField[] =>
  fields.map((f, i) => (i < from || by === 0 ? f : { ...f, start: f.start + by, end: f.end + by }));

/** `data` with `field` inserted before field `at`, the fields after it moved along by its width. Removing the field again gives back `data`.
 *  Absent, `field` is an 8-bit one just after the one before, under a fresh label.
 *  Throws if an explicit field is not a whole range of bits or starts outside the gap at `at`. */
export function insertPacketField(data: PacketData, at: number, field?: PacketField): PacketData {
  const before = data.fields[at - 1];
  const start = at === 0 || before === undefined ? 0 : packetFieldEnd(before);
  if (field !== undefined && !(Number.isInteger(field.start) && Number.isInteger(field.end) && field.end >= field.start)) {
    throw new Error(`insertPacketField: a field is a whole range of bits, and ${field.start} to ${field.end} is not`);
  }
  if (field !== undefined && field.start < start) throw new Error(`insertPacketField: a field at ${at} starts at bit ${start} or later, and ${field.start} is earlier`);
  const next = field ?? { start, end: start + 7, label: freshName('Field', data.fields.map((f) => f.label), data.fields.length + 1) };
  const after = data.fields[at];
  if (field !== undefined && after !== undefined && field.start > packetFieldBits(after).first) {
    throw new Error(`insertPacketField: a field at ${at} starts at bit ${packetFieldBits(after).first} or earlier, and ${field.start} is later`);
  }
  const room = width(next);
  const fields = insertAt(shifted(data.fields, at, room), at, next, 'insertPacketField');
  return editedPacket(data, fields, (i) => i === at ? undefined : data.fields[i < at ? i : i - 1]);
}

/** `data` without field `field`, the fields after it moved back by its width. Throws on a field it does not hold. */
export function removePacketField(data: PacketData, field: number): PacketData {
  const gone = data.fields[field];
  const fields = removeAt(data.fields, field, 'removePacketField');
  return { ...data, fields: gone === undefined ? fields : shifted(fields, field, -width(gone)) };
}

/** `data` with field `from` moved to index `to`, counted once it is taken out. Each field keeps its width and the
 *  gap before each place is kept, so the fields are laid again from the first one's start. */
export function movePacketField(data: PacketData, from: number, to: number): PacketData {
  if (from === to) return data;
  const moved = moveAt(data.fields, from, to, 'movePacketField');
  const gaps = data.fields.map((g, i) => packetFieldBits(g).first - (i === 0 ? 0 : packetFieldEnd(data.fields[i - 1]!)));
  let end = -1;
  const fields = moved.map((g, i) => {
    const start = end + 1 + gaps[i]!;
    end = start + width(g) - 1;
    return { ...g, start, end };
  });
  return editedPacket(data, fields, (i) => moved[i]);
}

/** `data` with field `field` `bits` wide, a whole number at least 1, counted as drawn, from the bit its start falls in;
 *  the fields after it moved by the change. */
export function setPacketBits(data: PacketData, field: number, bits: number): PacketData {
  if (!Number.isInteger(bits) || bits < 1) throw new Error(`setPacketBits: a field is a whole number of bits, at least 1, and ${bits} is not`);
  const target = data.fields[field];
  if (target === undefined) throw new Error(`setPacketBits: the packet holds no field ${field}`);
  const by = bits - width(target);
  if (by === 0) return data;
  const { first } = packetFieldBits(target);
  const fields = shifted(updateAt(data.fields, field, (f) => ({ ...f, end: first + bits - 1 }), 'setPacketBits'), field + 1, by);
  return editedPacket(data, fields, (i) => data.fields[i]);
}

/** `data` with field `field` drawn from bit `start`, the fields after it moved along with it. Throws on a start
 *  inside the field before it. */
export function setPacketStart(data: PacketData, field: number, start: number): PacketData {
  const target = data.fields[field];
  if (target === undefined) throw new Error(`setPacketStart: the packet holds no field ${field}`);
  const floor = field === 0 ? 0 : packetFieldEnd(data.fields[field - 1]!);
  if (!Number.isInteger(start) || start < floor) throw new Error(`setPacketStart: field ${field} starts at bit ${floor} or later, and ${start} is earlier`);
  const by = start - packetFieldBits(target).first;
  return by === 0 ? data : editedPacket(data, shifted(data.fields, field, by), (i) => data.fields[i]);
}

/** `data` with field `field` written as a count of bits after the field before (`+8`), or as a range. */
export const setPacketRelative = (data: PacketData, field: number, relative: boolean): PacketData => {
  const fields = updateAt(data.fields, field, (f) => ((f.relative ?? false) === relative ? f : withOptional(f, 'relative', relative ? true : undefined)), 'setPacketRelative');
  return fields[field] === data.fields[field] ? data : { ...data, fields };
};

/** `data` with `bits` to a row, held to {@link PACKET_MAX_BITS_PER_ROW}; `undefined` for the default 32. Throws on a
 *  count that is not whole or is under 1. */
export function setPacketBitsPerRow(data: PacketData, bits: number | undefined): PacketData {
  if (bits !== undefined && (!Number.isInteger(bits) || bits < 1)) throw new Error(`setPacketBitsPerRow: a row is a whole number of bits, at least 1, and ${bits} is not`);
  const held = bits === undefined ? bits : Math.min(bits, PACKET_MAX_BITS_PER_ROW);
  return data.bitsPerRow === held ? data : withOptional(data, 'bitsPerRow', held);
}

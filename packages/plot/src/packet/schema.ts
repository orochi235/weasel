/** A packet diagram as its options and one table of fields, each laid after the one before. */
import { integerOf, titleField } from '../editing/schemaKit';
import type { PlotSchema } from '../editing/schemaTypes';
import { PACKET_MAX_BIT, PACKET_MAX_BITS_PER_ROW } from './compile';
import { packetFieldBits } from './bits';
import { setPacketLabel } from './edit';
import {
  insertPacketField, movePacketField, removePacketField, setPacketBits, setPacketBitsPerRow, setPacketRelative, setPacketStart,
} from './structure';
import type { PacketData } from './types';

/** Refuse table edits that create or increase overflow, while allowing imported diagrams to be repaired. */
function drawableEdit(before: PacketData, after: PacketData): PacketData {
  const end = (data: PacketData) => data.fields.reduce((max, field) => Math.max(max, packetFieldBits(field).last), -1);
  const next = end(after);
  return next <= PACKET_MAX_BIT || next <= end(before) ? after : before;
}

export const packetSchema: PlotSchema<PacketData> = {
  fields: [
    titleField(),
    {
      key: 'bitsPerRow', label: 'Bits per row', type: { kind: 'number', min: 1, max: PACKET_MAX_BITS_PER_ROW, step: 1 }, optional: true,
      get: (d) => d.bitsPerRow,
      set: (d, v) => {
        const n = integerOf(v);
        return v === undefined || (n !== undefined && n >= 1) ? setPacketBitsPerRow(d, n === undefined ? n : Math.min(n, PACKET_MAX_BITS_PER_ROW)) : d;
      },
    },
  ],
  tables: [{
    key: 'fields', label: 'Fields', item: 'field',
    count: (d) => d.fields.length,
    columns: () => [
      {
        key: 'label', label: 'Label', type: { kind: 'string' },
        get: (d, _, r) => d.fields[r]?.label,
        set: (d, _, r, v) => (typeof v === 'string' ? setPacketLabel(d, r, v) : d),
      },
      {
        key: 'start', label: 'Start', type: { kind: 'number', min: 0, max: PACKET_MAX_BIT, step: 1 },
        get: (d, _, r) => { const f = d.fields[r]; return f && packetFieldBits(f).first; },
        set: (d, _, r, v) => {
          const n = integerOf(v);
          const before = d.fields[r - 1];
          const floor = r === 0 || before === undefined ? 0 : packetFieldBits(before).last + 1;
          return n !== undefined && n >= floor && floor <= PACKET_MAX_BIT ? drawableEdit(d, setPacketStart(d, r, Math.min(n, PACKET_MAX_BIT))) : d;
        },
      },
      {
        key: 'bits', label: 'Bits', type: { kind: 'number', min: 1, max: PACKET_MAX_BIT + 1, step: 1 },
        get: (d, _, r) => { const f = d.fields[r]; return f && packetFieldBits(f).count; },
        set: (d, _, r, v) => {
          const n = integerOf(v);
          return n !== undefined && n >= 1 ? drawableEdit(d, setPacketBits(d, r, Math.min(n, PACKET_MAX_BIT + 1))) : d;
        },
      },
      {
        key: 'end', label: 'End', type: { kind: 'number' }, readOnly: true,
        get: (d, _, r) => { const f = d.fields[r]; return f && packetFieldBits(f).last; },
        set: (d) => d,
      },
      {
        key: 'relative', label: 'Relative', type: { kind: 'boolean' },
        get: (d, _, r) => d.fields[r]?.relative ?? false,
        set: (d, _, r, v) => (typeof v === 'boolean' ? setPacketRelative(d, r, v) : d),
      },
    ],
    insert: (d, _, at) => drawableEdit(d, insertPacketField(d, at)),
    remove: (d, _, r) => removePacketField(d, r),
    move: (d, _, from, to) => movePacketField(d, from, to),
    rowLabel: (d, _, r) => d.fields[r]?.label ?? '',
  }],
};

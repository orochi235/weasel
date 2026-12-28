import type { DeltaOf } from './itemVariationStore';

interface Range {
  start: number;
  count: number;
  parent: number;
}

interface Position {
  sub: number;
  formats: number[];
  ranges: Range[];
  pairSets: boolean;
  classes: boolean;
  header: number;
}

interface Device {
  at: number;
  size: number;
}

interface Column {
  value: number;
  delta: number | null;
  device: Device | null;
}

type Values = Column[][];

const clamp = (n: number): number => Math.max(-32768, Math.min(32767, n));
const bytesOf = (format: number): number => {
  let size = 0;
  for (let bit = 0; bit < 8; bit++) if (format & (1 << bit)) size += 2;
  return size;
};

function positionOf(
  v: DataView, sub: number, type: number, spend: (steps: number) => void,
): Position | null {
  const kind = v.getUint16(sub);
  if (kind !== 1 && kind !== 2) return null;
  const formats = type === 1 ? [v.getUint16(sub + 4)] : [v.getUint16(sub + 4), v.getUint16(sub + 6)];
  if (formats.some((format) => format > 0xff) || !formats.some((format) => format & 0xf0)) return null;
  if (type === 2 && kind === 1) {
    const sets = v.getUint16(sub + 8);
    spend(sets);
    const ranges = Array.from({ length: sets }, (_, i) => {
      const parent = sub + v.getUint16(sub + 10 + i * 2);
      const count = v.getUint16(parent);
      spend(count);
      return { start: parent + 2, count, parent };
    });
    return { sub, formats, ranges, pairSets: true, classes: false, header: 10 + sets * 2 };
  }
  const classes = type === 2;
  const header = classes ? 16 : kind === 1 ? 6 : 8;
  const count = classes ? v.getUint16(sub + 12) * v.getUint16(sub + 14) : kind === 1 ? 1 : v.getUint16(sub + 6);
  spend(count);
  return { sub, formats, ranges: [{ start: sub + header, count, parent: sub }], pairSets: false, classes, header };
}

function deviceAt(v: DataView, at: number, deltaOf: DeltaOf): Pick<Column, 'device' | 'delta'> {
  const format = v.getUint16(at + 4);
  if (format === 0x8000) return { device: null, delta: Math.round(deltaOf(v.getUint16(at), v.getUint16(at + 2))) };
  const count = v.getUint16(at + 2) - v.getUint16(at) + 1;
  if (format < 1 || format > 3 || count < 1) throw new RangeError('invalid positioning Device table');
  const size = 6 + 2 * Math.ceil((count * (1 << format)) / 16);
  if (at + size > v.byteLength) throw new RangeError('a Device table runs past GPOS');
  return { device: { at, size }, delta: null };
}

function readValues(v: DataView, at: number, parent: number, formats: number[], deltaOf: DeltaOf): Values {
  return formats.map((format) => {
    const deviceStart = at + bytesOf(format & 15);
    let deviceAtWord = deviceStart;
    const values = Array.from({ length: 4 }, (_, bit): Column => {
      const value = format & (1 << bit) ? v.getInt16(at) : 0;
      if (format & (1 << bit)) at += 2;
      const hasDevice = format & (16 << bit);
      const offset = hasDevice ? v.getUint16(deviceAtWord) : 0;
      if (hasDevice) deviceAtWord += 2;
      return { value, ...(offset ? deviceAt(v, parent + offset, deltaOf) : { delta: null, device: null }) };
    });
    at = deviceAtWord;
    return values;
  });
}

function visitValues(
  v: DataView, position: Position, deltaOf: DeltaOf,
  visit: (at: number, range: Range, index: number, values: Values) => void,
): void {
  const prefix = position.pairSets ? 2 : 0;
  const stride = prefix + position.formats.reduce((size, format) => size + bytesOf(format), 0);
  for (const range of position.ranges) {
    for (let i = 0; i < range.count; i++) {
      const at = range.start + i * stride + prefix;
      visit(at, range, i, readValues(v, at, range.parent, position.formats, deltaOf));
    }
  }
}

function formatsOf(v: DataView, position: Position, deltaOf: DeltaOf): number[] | null {
  const deltas = position.formats.map(() => 0);
  const devices = position.formats.map(() => 0);
  visitValues(v, position, deltaOf, (_at, _range, _index, values) => {
    values.forEach((columns, i) => columns.forEach(({ delta, device }, bit) => {
      if (delta !== null) deltas[i]! |= 1 << bit;
      if (device) devices[i]! |= 1 << bit;
    }));
  });
  if (!deltas.some(Boolean)) return null;
  return position.formats.map((format, i) => {
    const converted = deltas[i]! & ~format;
    return (format & ~((converted & ~devices[i]!) << 4)) | converted;
  });
}

function settleValues(
  values: Values, formats: number[],
  word: (value: number) => void, deviceWord: (device: Device | null) => void,
): void {
  values.forEach((columns, i) => {
    const format = formats[i]!;
    columns.forEach(({ value, delta }, bit) => { if (format & (1 << bit)) word(clamp(value + (delta ?? 0))); });
    columns.forEach(({ device }, bit) => { if (format & (16 << bit)) deviceWord(device); });
  });
}

export class LayoutOverflow extends Error {}

export function offset16(offset: number): number {
  if (offset < 0 || offset > 0xffff) throw new LayoutOverflow();
  return offset;
}

class SubtableWriter {
  private readonly bytes: number[] = [];

  get length(): number { return this.bytes.length; }

  constructor(private readonly v: DataView) {}

  copy(at: number, size: number): void {
    for (let i = 0; i < size; i++) this.bytes.push(this.v.getUint8(at + i));
  }

  word(value: number): void {
    this.bytes.push((value >>> 8) & 0xff, value & 0xff);
  }

  setWord(at: number, value: number): void {
    this.bytes[at] = (value >>> 8) & 0xff;
    this.bytes[at + 1] = value & 0xff;
  }

  copyReference(slot: number, at: number, size: number): void {
    this.setWord(slot, offset16(this.length));
    this.copy(at, size);
  }

  data(): Uint8Array { return Uint8Array.from(this.bytes); }
}

function metadataSize(v: DataView, at: number, classes: boolean): number {
  const format = v.getUint16(at);
  if (format === 2) return 4 + 6 * v.getUint16(at + 2);
  if (format === 1) return classes ? 6 + 2 * v.getUint16(at + 4) : 4 + 2 * v.getUint16(at + 2);
  throw new RangeError('unknown positioning coverage or class format');
}

function rebuild(
  v: DataView, pos: Position, formats: number[], deltaOf: DeltaOf, spend: (steps: number) => void,
): Uint8Array {
  const out = new SubtableWriter(v);
  out.copy(pos.sub, pos.header);
  formats.forEach((format, i) => out.setWord(4 + i * 2, format));

  const references: { slot: number; parent: number; device: Device }[] = [];
  let parent = 0;
  pos.ranges.forEach((range, index) => {
    if (pos.pairSets) {
      parent = out.length;
      out.setWord(10 + index * 2, offset16(parent));
      out.word(range.count);
    }
    visitValues(v, { ...pos, ranges: [range] }, deltaOf, (at, _range, _i, values) => {
      if (pos.pairSets) out.copy(at - 2, 2);
      settleValues(values, formats, (value) => out.word(value), (device) => {
        if (device) references.push({ slot: out.length, parent, device });
        out.word(0);
      });
    });
  });

  for (const slot of pos.classes ? [2, 8, 10] : [2]) {
    const at = pos.sub + v.getUint16(pos.sub + slot);
    const size = metadataSize(v, at, slot !== 2);
    spend(size);
    out.copyReference(slot, at, size);
  }
  const devices = new Map<number, number>();
  for (const { slot, parent: base, device } of references) {
    let at = devices.get(device.at);
    if (at === undefined) {
      at = out.length;
      spend(device.size);
      out.copy(device.at, device.size);
      devices.set(device.at, at);
    }
    out.setWord(slot, offset16(at - base));
  }
  return out.data();
}

/** Settles a SinglePos or PairPos subtable, rewriting records whose width, format, or sharing requires it. */
export function settlePosition(
  v: DataView, sub: number, type: number, deltaOf: DeltaOf, spend: (steps: number) => void,
  write: (at: number, value: number) => void, sharedSets: ReadonlySet<number> | null,
): Uint8Array | null {
  const pos = positionOf(v, sub, type, spend);
  if (!pos) return null;
  const formats = formatsOf(v, pos, deltaOf);
  if (!formats) return null;
  // PairSet records can be shared by different subtables, each with its own ValueFormats.
  const shared = pos.pairSets && (sharedSets === null || pos.ranges.some(({ parent }) => sharedSets.has(parent)));
  if (shared || formats.some((format, i) => format !== pos.formats[i])) {
    return rebuild(v, pos, formats, deltaOf, spend);
  }
  visitValues(v, pos, deltaOf, (at, { parent }, _i, values) => {
    const word = (value: number) => { write(at, value); at += 2; };
    settleValues(values, formats, word, (device) => word(device ? device.at - parent : 0));
  });
  return null;
}

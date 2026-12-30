import { describe, expect, it } from 'vitest';
import { compilePlot } from '../plotData';
import { PLOT_THEME } from '../theme';
import {
  insertPacketField, movePacketField, removePacketField, setPacketBits, setPacketBitsPerRow, setPacketRelative, setPacketStart,
} from './structure';
import { packetPieces } from './compile';
import { packetSchema } from './schema';
import type { PacketData } from './types';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const compiles = (d: PacketData) => expect(compilePlot(d, { width: 600, height: 400 }, PLOT_THEME, measure).length).toBeGreaterThan(0);
const bits = (d: PacketData) => d.fields.map((f) => `${f.label}:${f.start}-${f.end}`);

const P: PacketData = { kind: 'packet', fields: [{ start: 0, end: 7, label: 'a' }, { start: 8, end: 15, label: 'b' }, { start: 20, end: 23, label: 'c' }] };

describe('packet structure', () => {
  it('builds a packet from nothing, each field just after the one before', () => {
    let d = insertPacketField({ kind: 'packet', fields: [] }, 0);
    d = insertPacketField(d, 1);
    expect(bits(d)).toEqual(['Field 1:0-7', 'Field 2:8-15']);
    compiles(d);
  });

  it('moves the fields after an inserted or removed one by its width', () => {
    expect(bits(insertPacketField(P, 1))).toEqual(['a:0-7', 'Field 4:8-15', 'b:16-23', 'c:28-31']);
    expect(bits(removePacketField(P, 0))).toEqual(['b:0-7', 'c:12-15']);
  });

  it('keeps the gap after the insertion point, so removing the inserted field gives the packet back', () => {
    const G: PacketData = { kind: 'packet', fields: [{ start: 0, end: 7, label: 'a' }, { start: 16, end: 23, label: 'b' }] };
    const added = insertPacketField(G, 1);
    expect(bits(added)).toEqual(['a:0-7', 'Field 3:8-15', 'b:24-31']);
    expect(removePacketField(added, 1)).toEqual(G);
    expect(() => insertPacketField(G, 1, { start: 20, end: 21, label: 'x' })).toThrow(/bit 16 or earlier/);
  });

  it('lays fields again in their new order, each keeping its width, each place its gap', () => {
    expect(bits(movePacketField(P, 2, 0))).toEqual(['c:0-3', 'a:4-11', 'b:16-23']);
    expect(() => movePacketField(P, 0, 3)).toThrow(/cannot move to 3/);
  });

  it('grows, shrinks and moves a field, pushing those after it', () => {
    expect(bits(setPacketBits(P, 0, 4))).toEqual(['a:0-3', 'b:4-11', 'c:16-19']);
    expect(bits(setPacketStart(P, 1, 10))).toEqual(['a:0-7', 'b:10-17', 'c:22-25']);
    expect(() => setPacketStart(P, 1, 7)).toThrow(/bit 8 or later/);
    expect(() => setPacketBits(P, 0, 0)).toThrow(/at least 1/);
  });

  it('refuses added overflow per field and permits repair of imported overflow', () => {
    const data: PacketData = { kind: 'packet', fields: [
      { start: 0, end: 5000, label: 'a' }, { start: 4088, end: 4095, label: 'b' },
    ] };
    const table = packetSchema.tables[0]!;
    const count = table.columns(data, [])[2]!;
    expect(() => setPacketBits(data, 1, 16)).toThrow(RangeError);
    expect(count.set(data, [], 1, 16)).toBe(data);
    expect(setPacketBits(data, 0, 4999).fields[0]!.end).toBe(4998);
    const full = { ...data, fields: [{ ...data.fields[0]!, end: 4087 }, data.fields[1]!] };
    expect(() => insertPacketField(full, 1)).toThrow(RangeError);
    expect(() => insertPacketField(full, 2)).toThrow(RangeError);
    expect(() => setPacketStart(full, 1, 4089)).toThrow(RangeError);
    expect(table.insert!(full, [], 1)).toBe(full);
    const gapped = { ...full, fields: [{ ...full.fields[0]!, end: 4079 }, full.fields[1]!] };
    expect(movePacketField(gapped, 1, 0).fields[1]!.end).toBe(4095);
    const overflow = { ...data, fields: [{ start: 0, end: 7, label: 'first' }, { start: 8, end: 5000, label: 'second' }] };
    expect(() => movePacketField(overflow, 1, 0)).toThrow(RangeError);
    expect(table.move!(overflow, [], 1, 0)).toBe(overflow);
  });

  it('sets how a field is written and the row width', () => {
    expect(setPacketRelative(P, 1, true).fields[1]).toEqual({ start: 8, end: 15, label: 'b', relative: true });
    expect(setPacketRelative(setPacketRelative(P, 1, true), 1, false)).toEqual(P);
    expect(setPacketBitsPerRow(setPacketBitsPerRow(P, 16), undefined)).toEqual(P);
    expect(() => setPacketBitsPerRow(P, 0)).toThrow(/at least 1/);
    expect(setPacketBitsPerRow(P, 256).bitsPerRow).toBe(128);
    expect(setPacketBitsPerRow({ ...P, bitsPerRow: 128 }, 256).bitsPerRow).toBe(128);
    compiles(setPacketBitsPerRow(P, 16));
  });

  it('reads a fractional bit as the bit it falls in, in every edit and every cell', () => {
    const F: PacketData = { kind: 'packet', fields: [{ start: 0.5, end: 2, label: 'f' }, { start: 3.5, end: 7.25, label: 'g' }] };
    expect(setPacketBits(F, 0, 3)).toBe(F);
    expect(setPacketStart(F, 0, 0)).toBe(F);
    expect(bits(setPacketBits(F, 0, 4))).toEqual(['f:0.5-3', 'g:4.5-8.25']);
    expect(bits(setPacketStart(F, 0, 1))).toEqual(['f:1.5-3', 'g:4.5-8.25']);
    expect(() => setPacketStart(F, 1, 2)).toThrow(/bit 3 or later/);
    expect(bits(insertPacketField(F, 1))).toEqual(['f:0.5-2', 'Field 3:3-10', 'g:11.5-15.25']);
    expect(bits(movePacketField(F, 1, 0))).toEqual(['g:0-4', 'f:5-7']);
    const [, start, count, end] = packetSchema.tables[0]!.columns(F, []);
    expect([start!.get(F, [], 0), count!.get(F, [], 0), end!.get(F, [], 0)]).toEqual([0, 3, 2]);
    expect(count!.set(F, [], 0, 3)).toBe(F);
    const resized = setPacketBits(F, 0, 1);
    expect(count!.get(resized, [], 0)).toBe(1);
    expect(packetPieces(resized.fields[0]!, 32)).toEqual([{ row: 0, lo: 0, hi: 0 }]);
    expect(bits(removePacketField(F, 0))).toEqual(['g:0.5-4.25']);
  });

  it('treats an imported backward field as occupying no bits', () => {
    const data: PacketData = { kind: 'packet', fields: [
      { start: 15, end: 8, label: 'a' }, { start: 4092, end: 4095, label: 'b' },
    ] };
    expect(bits(removePacketField(data, 0))).toEqual(['b:4092-4095']);
    const short = { ...data, fields: [data.fields[0]!, { start: 20, end: 23, label: 'b' }] };
    expect(bits(insertPacketField(short, 1))).toEqual(['a:15-8', 'Field 3:15-22', 'b:28-31']);
    expect(bits(movePacketField(short, 0, 1))).toEqual(['b:15-18', 'a:24-23']);
    expect(bits(setPacketStart(short, 1, 15))).toEqual(['a:15-8', 'b:15-18']);
    expect(bits(setPacketBits(short, 0, 1))).toEqual(['a:15-15', 'b:21-24']);
  });

  it('refuses a field inserted over the one before it', () => {
    expect(() => insertPacketField(P, 1, { start: 2, end: 5, label: 'x' })).toThrow(/insertPacketField/);
    expect(() => insertPacketField(P, 1, { start: 16, end: 15, label: 'x' })).toThrow(/whole range/);
    expect(() => insertPacketField(P, 1, { start: NaN, end: 9, label: 'x' })).toThrow(/whole range/);
    expect(() => insertPacketField(P, 1, { start: 8.5, end: 9, label: 'x' })).toThrow(/whole range/);
    expect(bits(insertPacketField(P, 1, { start: 8, end: 9, label: 'x' }))).toEqual(['a:0-7', 'x:8-9', 'b:10-17', 'c:22-25']);
  });
});

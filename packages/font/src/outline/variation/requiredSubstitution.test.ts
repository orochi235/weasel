import { expect, it } from 'vitest';
import { latnWithLanguage, oneLookup, perScriptKern, u16, u32 } from '../kerning/gposTable.fixture';
import { writeSfnt } from '../container/writeSfnt';
import { requiredSubstitution } from './requiredSubstitution';

function single(start: number, count: number, delta: number): number[] {
  const bytes = [...u16(1), ...u16(6), ...u16(delta), ...u16(1), ...u16(count)];
  for (let i = 0; i < count; i++) bytes.push(...u16(start + i));
  while (bytes.length < 24) bytes.push(0);
  return bytes;
}

function substitution(bytes: number[], gdef: number[] = []): (gid: number) => number {
  const gsub = Uint8Array.from(bytes);
  const v = new DataView(gsub.buffer);
  const features = v.getUint16(6);
  for (let i = 0; i < v.getUint16(features); i++) v.setUint32(features + 2 + i * 6, 0x7276726e);
  const lookups = v.getUint16(8);
  for (let i = 0; i < v.getUint16(lookups); i++) v.setUint16(lookups + v.getUint16(lookups + 2 + i * 2), 1);
  const font = writeSfnt(new Map([['GSUB', gsub], ['GDEF', Uint8Array.from(gdef)]]));
  return requiredSubstitution(font, undefined) ?? ((gid) => gid);
}

it('takes the first script that substitutes the glyph, including required features', () => {
  const bytes = perScriptKern(single(1, 3, 1), single(1, 1, 10));
  bytes.splice(42, 4, ...u16(1), ...u16(0));
  const substitute = substitution(bytes);
  expect(substitute(1)).toBe(11);
  expect(substitute(3)).toBe(4);
});

it('skips rvrn lookups specific to a language', () => {
  const substitute = substitution(latnWithLanguage(single(1, 1, 1), single(2, 1, 10)));
  expect(substitute(1)).toBe(2);
  expect(substitute(2)).toBe(2);
});

it.each([[8, 2, 3], [0x10, 12, 3]])('applies GDEF mark filtering flags %s', (flags, first, second) => {
  const bytes = oneLookup(0, single(2, 2, 10), 1);
  bytes.splice(32, 2, ...u16(flags));
  bytes.splice(36, 2, ...u16(10));
  bytes.splice(38, 0, ...u16(0));
  const gdef = [
    ...u32(0x00010002), ...u16(14), ...u16(0), ...u16(0), ...u16(0), ...u16(24),
    ...u16(1), ...u16(2), ...u16(2), ...u16(3), ...u16(3),
    ...u16(1), ...u16(1), ...u32(8), ...u16(1), ...u16(1), ...u16(2),
  ];
  const substitute = substitution(bytes, gdef);
  expect(substitute(2)).toBe(first);
  expect(substitute(3)).toBe(second);
});

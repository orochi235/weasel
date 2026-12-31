/** GPOS tables built byte by byte for the kerning reader's tests. */

/** A one-table sfnt holding `gpos` as its GPOS table. */
export function sfntWithGpos(gpos: number[]): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(12 + 16 + gpos.length));
  out.setUint32(0, 0x00010000);
  out.setUint16(4, 1);
  [...'GPOS'].forEach((c, i) => out.setUint8(12 + i, c.charCodeAt(0)));
  out.setUint32(12 + 8, 28);
  out.setUint32(12 + 12, gpos.length);
  gpos.forEach((b, i) => out.setUint8(28 + i, b));
  return out.buffer;
}

export const u16 = (n: number) => [n >> 8, n & 0xff];
export const u32 = (n: number) => [...u16(n >>> 16), ...u16(n & 0xffff)];

/** A GPOS whose one `kern` lookup is an extension `subtableOffset` past the lookup, pointing `extensionOffset` past
 *  its own header. */
export function kernExtension(extensionOffset: number, subtableOffset = 8): number[] {
  return [
    ...u32(0x00010000), ...u16(0), ...u16(10), ...u16(24), // version, script, feature and lookup lists
    // FeatureList at 10: one record, 'kern', its table 8 bytes on.
    ...u16(1), 0x6b, 0x65, 0x72, 0x6e, ...u16(8),
    // Feature at 18: no params, one lookup, index 0.
    ...u16(0), ...u16(1), ...u16(0),
    // LookupList at 24: one lookup, 4 bytes on.
    ...u16(1), ...u16(4),
    // Lookup at 28: type 9, no flags, one subtable, 8 bytes on.
    ...u16(9), ...u16(0), ...u16(1), ...u16(subtableOffset),
    // Extension at 36: format 1, wrapping a pair lookup.
    ...u16(1), ...u16(2), ...u32(extensionOffset),
  ];
}

/** A PairPos format 1 subtable kerning glyph 1 then `second` by `value`. */
export function pairPos(second: number, value: number): number[] {
  return [
    ...u16(1), ...u16(12), ...u16(4), ...u16(0), ...u16(1), ...u16(18), // format, coverage, XAdvance only, one PairSet
    ...u16(1), ...u16(1), ...u16(1), // Coverage at 12: format 1, glyph 1
    ...u16(1), ...u16(second), ...u16(value & 0xffff), // PairSet at 18
  ];
}

/**
 * A GPOS whose `DFLT` and `latn` scripts each name one `kern` feature with a lookup of its own, the first holding
 * `dflt` and the second `latn`.
 */
export function perScriptKern(dflt: number[], latn: number[]): number[] {
  const langSys = (feature: number) => [...u16(4), ...u16(0), ...u16(0), ...u16(0xffff), ...u16(1), ...u16(feature)];
  return [
    ...u32(0x00010000), ...u16(10), ...u16(48), ...u16(74),
    // ScriptList at 10: DFLT 14 on, latn 26 on.
    ...u16(2), 0x44, 0x46, 0x4c, 0x54, ...u16(14), 0x6c, 0x61, 0x74, 0x6e, ...u16(26),
    ...langSys(0), ...langSys(1),
    // FeatureList at 48: two `kern` features, 14 and 20 on, naming lookups 0 and 1.
    ...u16(2), 0x6b, 0x65, 0x72, 0x6e, ...u16(14), 0x6b, 0x65, 0x72, 0x6e, ...u16(20),
    ...u16(0), ...u16(1), ...u16(0), ...u16(0), ...u16(1), ...u16(1),
    // LookupList at 74: lookups 6 and 14 on, their subtables follow both lookup headers.
    ...u16(2), ...u16(6), ...u16(14),
    ...u16(2), ...u16(0), ...u16(1), ...u16(16),
    ...u16(2), ...u16(0), ...u16(1), ...u16(8 + dflt.length),
    ...dflt, ...latn,
  ];
}

/**
 * A GPOS whose one `latn` script has a default LangSys naming a `kern` feature with a lookup holding `dflt`, and an
 * `NLD ` LangSys naming one with a lookup holding `language`.
 */
export function latnWithLanguage(dflt: number[], language: number[]): number[] {
  const langSys = (feature: number) => [...u16(0), ...u16(0xffff), ...u16(1), ...u16(feature)];
  return [
    ...u32(0x00010000), ...u16(10), ...u16(44), ...u16(70),
    // ScriptList at 10: latn 8 on; its Script table's default LangSys 10 on, NLD's 18 on.
    ...u16(1), 0x6c, 0x61, 0x74, 0x6e, ...u16(8),
    ...u16(10), ...u16(1), 0x4e, 0x4c, 0x44, 0x20, ...u16(18), ...langSys(0), ...langSys(1),
    // FeatureList at 44: two `kern` features, 14 and 20 on, naming lookups 0 and 1.
    ...u16(2), 0x6b, 0x65, 0x72, 0x6e, ...u16(14), 0x6b, 0x65, 0x72, 0x6e, ...u16(20),
    ...u16(0), ...u16(1), ...u16(0), ...u16(0), ...u16(1), ...u16(1),
    // LookupList at 70: lookups 6 and 14 on, their subtables follow both lookup headers.
    ...u16(2), ...u16(6), ...u16(14),
    ...u16(2), ...u16(0), ...u16(1), ...u16(16),
    ...u16(2), ...u16(0), ...u16(1), ...u16(8 + dflt.length),
    ...dflt, ...language,
  ];
}

/** A GPOS whose `kern` feature names lookup `index` of a LookupList holding one, behind which `stray` sits where a
 *  second offset would be; both offsets point at a lookup of `type` holding `subtable`. */
export function oneLookup(index: number, subtable: number[], type = 2): number[] {
  return [
    ...u32(0x00010000), ...u16(0), ...u16(10), ...u16(24),
    ...u16(1), 0x6b, 0x65, 0x72, 0x6e, ...u16(8),
    ...u16(0), ...u16(1), ...u16(index),
    // LookupList at 24: one lookup 6 on, then a stray word holding the same offset.
    ...u16(1), ...u16(6), ...u16(6),
    ...u16(type), ...u16(0), ...u16(1), ...u16(8),
    ...subtable,
  ];
}

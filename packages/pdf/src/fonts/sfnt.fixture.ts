/** A table for `tinySfnt`: its bytes, or a directory entry pointing wherever `at` says. */
type TableSpec = Uint8Array | { at: number; length: number };

const pad4 = (n: number) => (n + 3) & ~3;

/**
 * A minimal TrueType sfnt of `count` glyphs whose first records are `glyphs` and the rest empty, with
 * one advance for every glyph, long `loca` offsets, a version 1.0 `maxp`, and any `extra` tables.
 */
export function tinySfnt(glyphs: Uint8Array[], count = glyphs.length, extra: Record<string, TableSpec> = {}): ArrayBuffer {
  const head = new Uint8Array(54);
  new DataView(head.buffer).setUint16(18, 1000);
  new DataView(head.buffer).setInt16(50, 1);
  const hhea = new Uint8Array(36);
  new DataView(hhea.buffer).setUint16(34, 1);
  const maxp = new Uint8Array(32);
  const mv = new DataView(maxp.buffer);
  mv.setUint32(0, 0x00010000);
  mv.setUint16(4, count);
  // Maxima stated generously, past any record a test writes: points, contours, composite points and
  // contours, zones, twilight points, storage, function and instruction defs, stack, instruction size,
  // component elements, and component depth.
  [4096, 512, 4096, 512, 2, 0, 0, 0, 0, 256, 0xffff, 64, 16].forEach((n, i) => mv.setUint16(6 + i * 2, n));
  const hmtx = new Uint8Array(4 + (count - 1) * 2);
  new DataView(hmtx.buffer).setUint16(0, 500);
  const loca = new Uint8Array((count + 1) * 4);
  const glyf = new Uint8Array(glyphs.reduce((n, g) => n + pad4(g.byteLength), 0));
  let cursor = 0;
  for (let gid = 0; gid <= count; gid++) {
    new DataView(loca.buffer).setUint32(gid * 4, cursor);
    const g = glyphs[gid];
    if (g) glyf.set(g, cursor);
    cursor += g ? pad4(g.byteLength) : 0;
  }
  const tables: [string, TableSpec][] = Object.entries({ glyf, head, hhea, hmtx, loca, maxp, ...extra });
  tables.sort(([a], [b]) => (a < b ? -1 : 1));
  const bytes = tables.reduce((n, [, t]) => n + (t instanceof Uint8Array ? pad4(t.byteLength) : 0), 0);
  const out = new Uint8Array(12 + tables.length * 16 + bytes);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x00010000);
  v.setUint16(4, tables.length);
  let at = 12 + tables.length * 16;
  tables.forEach(([tag, t], i) => {
    const rec = 12 + i * 16;
    for (let c = 0; c < 4; c++) out[rec + c] = tag.charCodeAt(c);
    if (t instanceof Uint8Array) {
      out.set(t, at);
      v.setUint32(rec + 8, at);
      v.setUint32(rec + 12, t.byteLength);
      at += pad4(t.byteLength);
    } else {
      v.setUint32(rec + 8, t.at);
      v.setUint32(rec + 12, t.length);
    }
  });
  return out.buffer;
}

/** A glyph record of `words`, each written as a big-endian uint16. */
export const glyphOf = (...words: number[]): Uint8Array => {
  const out = new Uint8Array(words.length * 2);
  const v = new DataView(out.buffer);
  for (const [i, w] of words.entries()) v.setUint16(i * 2, w & 0xffff);
  return out;
};

import { glyphTurn, QUAD_STRIDE } from '@weasel-js/text';
import { GLYPH_INSTANCE_FLOATS } from '../shaders/glyphLayer';

/** A growing buffer of glyph instances (`shaders/glyphLayer.ts`). */
export class InstanceWriter {
  data = new Float32Array(GLYPH_INSTANCE_FLOATS * 256);
  count = 0;

  group(
    quads: ArrayLike<number>, start: number, end: number, ox: number, oy: number, r: number, g: number, b: number, a: number,
    packed: number, tanItalic: number,
  ): void {
    const n = (end - start) / QUAD_STRIDE;
    this.reserve(this.count + n);
    let i = this.count * GLYPH_INSTANCE_FLOATS;
    const d = this.data;
    for (let at = start; at < end; at += QUAD_STRIDE) {
      const [cos, sin] = glyphTurn(quads[at + 10]);
      const baseline = quads[at + 8], pen = quads[at + 9];
      const x = pen + ox, y = baseline + oy;
      const nearX = Math.fround(x), nearY = Math.fround(y);
      d[i] = quads[at] - pen; d[i + 1] = quads[at + 1] - baseline; d[i + 2] = quads[at + 2] - pen; d[i + 3] = quads[at + 3] - baseline;
      d[i + 4] = quads[at + 4]; d[i + 5] = quads[at + 5]; d[i + 6] = quads[at + 6]; d[i + 7] = quads[at + 7];
      d[i + 8] = nearX; d[i + 9] = nearY; d[i + 10] = cos; d[i + 11] = sin;
      d[i + 12] = r; d[i + 13] = g; d[i + 14] = b; d[i + 15] = a;
      d[i + 16] = packed; d[i + 17] = tanItalic; d[i + 18] = x - nearX; d[i + 19] = y - nearY;
      i += GLYPH_INSTANCE_FLOATS;
    }
    this.count += n;
  }

  private reserve(instances: number): void {
    if (instances * GLYPH_INSTANCE_FLOATS <= this.data.length) return;
    let size = this.data.length;
    while (size < instances * GLYPH_INSTANCE_FLOATS) size *= 2;
    const grown = new Float32Array(size);
    grown.set(this.data.subarray(0, this.count * GLYPH_INSTANCE_FLOATS));
    this.data = grown;
  }
}

/** `u_fieldScale` for a span; slots it gives no atlas keep whatever a previous draw wrote, which nothing reads. */
const FIELD_SCALES = new Float32Array(2 * BATCH_TEXTURE_SLOTS);
const MODEL = new Float64Array(9);

import { attributeBytes, type RecordedLayout } from './recordedLayout';

/** A span of bytes, from the first to past the last. */
export type ByteRange = readonly [from: number, to: number];

/**
 * What a draw reads: the lowest and highest vertex index it takes (`null` for none, `undefined` where its indices
 * are unknown), and how many instances it draws.
 */
export interface DrawnWindow {
  readonly vertices: readonly [first: number, last: number] | null | undefined;
  readonly instances: number;
}

const INDEX_ARRAYS: ReadonlyMap<number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor> = new Map<
  number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor
>([[0x1401, Uint8Array], [0x1403, Uint16Array], [0x1405, Uint32Array]]);

/**
 * The lowest and highest index among `count` indices of `type` at byte `offset` of `bytes`, less the primitive
 * restart index WebGL 2 always skips; `null` where every one is a restart, and `undefined` where the indices cannot be
 * read (an unknown type, a misaligned offset, or a window past the bytes).
 */
export function indexSpan(bytes: Uint8Array, count: number, type: number, offset: number): DrawnWindow['vertices'] {
  const Indices = INDEX_ARRAYS.get(type);
  if (!Indices) return undefined;
  const size = Indices.BYTES_PER_ELEMENT;
  const start = bytes.byteOffset + offset;
  if (offset < 0 || start % size !== 0 || offset + count * size > bytes.byteLength) return undefined;
  // A typed array over a shared buffer reads as one over a plain one.
  const indices = new Indices(bytes.buffer as ArrayBuffer, start, count);
  const restart = 2 ** (8 * size) - 1;
  let first = Infinity, last = -Infinity;
  for (const index of indices) {
    if (index === restart) continue;
    first = Math.min(first, index);
    last = Math.max(last, index);
  }
  return first <= last ? [first, last] : null;
}

/**
 * The bytes of `buffer` that the enabled attributes of `layout` read in `window`, one range per attribute; an
 * attribute with a divisor steps by instance. `undefined` means the whole buffer, where the vertices or an
 * attribute's size are unknown.
 */
export function readRanges(layout: RecordedLayout, buffer: object, window: DrawnWindow): ByteRange[] | undefined {
  if (window.vertices === null) return [];
  const ranges: ByteRange[] = [];
  for (const [index, pointer] of layout.pointers) {
    if (pointer.buffer !== buffer || !layout.enabled.has(index)) continue;
    const bytes = attributeBytes(pointer);
    if (bytes === undefined) return undefined;
    const step = pointer.byteStride || bytes;
    const divisor = layout.divisors.get(index) ?? 0;
    const span = divisor > 0 ? [0, Math.floor((window.instances - 1) / divisor)] as const : window.vertices;
    if (span === undefined) return undefined;
    ranges.push([pointer.offset + span[0] * step, pointer.offset + span[1] * step + bytes]);
  }
  return ranges;
}

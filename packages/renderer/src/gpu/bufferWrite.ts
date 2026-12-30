import { isTypedArray } from './typedArray';

/** The bytes of `data` a write sends: `srcOffset` and `length` count elements of a typed array, bytes of anything else.
 *  Throws a `RangeError` for a range outside `data` itself, which both backends drop with an error. */
export function bytesOf(data: ArrayBufferView, srcOffset = 0, length?: number): Uint8Array {
  const per = 'BYTES_PER_ELEMENT' in data ? (data as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT : 1;
  const elements = data.byteLength / per;
  const count = length ?? elements - srcOffset;
  if (srcOffset < 0 || count < 0 || srcOffset + count > elements) {
    throw new RangeError(`weasel: a buffer write reads elements ${srcOffset}–${srcOffset + count}, past its source's ${elements}`);
  }
  return new Uint8Array(data.buffer, data.byteOffset + srcOffset * per, count * per);
}

/** Throw for a write of `dstByteOffset`–`end` past a buffer of `size` bytes, which either backend drops with an error. */
export function checkBufferWrite(dstByteOffset: number, end: number, size: number): void {
  if (dstByteOffset >= 0 && end <= size) return;
  throw new RangeError(`weasel: a buffer write covers ${dstByteOffset}–${end}, past the buffer's ${size} bytes`);
}

/** Throw for a 16-bit index of 65535 among the `length` elements of `data` an index buffer is sent from `srcOffset`:
 *  WebGL2 always reads it as a primitive restart, dropping its triangle, where WebGPU reads a vertex. Only a
 *  `Uint16Array` says it holds 16-bit indices. */
export function checkIndices(kind: 'vertex' | 'index', data: number | ArrayBufferView, srcOffset = 0, length?: number): void {
  if (kind !== 'index' || !isTypedArray(data, 'Uint16Array')) return;
  const at = data.indexOf(0xFFFF, srcOffset);
  if (at < 0 || at >= (length === undefined ? data.length : srcOffset + length)) return;
  throw new RangeError(`weasel: index ${at} is 65535, which a uint16 index buffer cannot address; use uint32 indices`);
}

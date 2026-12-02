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

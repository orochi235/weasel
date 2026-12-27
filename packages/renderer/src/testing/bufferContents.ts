import type { GLCall } from './glRecorder';
import { tagOf } from './recordedArg';

/** A span of bytes, from the first to past the last. */
type ByteRange = readonly [from: number, to: number];

const isFloats = (data: unknown): data is Float32Array => tagOf(data) === '[object Float32Array]';

/** What a recorded buffer holds. */
interface Contents {
  /** The bytes `bufferData` gave it room for, `undefined` where the recorder saw no allocation. */
  size: number | undefined;
  /** Its bytes, zero past the end of the array. */
  bytes: Uint8Array;
  /** The ranges of it whose bytes are known, in order, none touching the next. */
  known: readonly ByteRange[];
}

/** A write WebGL accepts: the bytes from `at` on, and the floats among them, where it was given floats. */
export interface BufferWrite {
  readonly at: number;
  readonly bytes: number;
  /** Whether it reallocates the buffer, dropping all it held. */
  readonly whole: boolean;
  readonly floats: Float32Array | undefined;
}

/** `ranges` less the bytes `from` to `to`. */
const without = (ranges: readonly ByteRange[], from: number, to: number): ByteRange[] => ranges.flatMap(([a, b]): ByteRange[] => (
  b <= from || a >= to ? [[a, b]] : [[a, from] as const, [to, b] as const].filter(([x, y]) => x < y)
));

/** `ranges` and the bytes `from` to `to`, joined to any they touch. */
function including(ranges: readonly ByteRange[], from: number, to: number): ByteRange[] {
  if (from >= to) return [...ranges];
  const touching = ranges.filter(([a, b]) => a <= to && b >= from);
  const joined: ByteRange = [Math.min(from, ...touching.map(([a]) => a)), Math.max(to, ...touching.map(([, b]) => b))];
  return [...ranges.filter((range) => !touching.includes(range)), joined].sort((x, y) => x[0] - y[0]);
}

/** The bytes a write takes from `source`, its window counted in elements and a length of 0 running to the end;
 *  `null` for a window past the end. */
function sourceBytes(source: ArrayBufferLike | ArrayBufferView, from: number, length: number): Uint8Array | null {
  if (!ArrayBuffer.isView(source)) return new Uint8Array(source);
  const size = 'BYTES_PER_ELEMENT' in source ? Number(source.BYTES_PER_ELEMENT) : 1;
  const bytes = length * size || source.byteLength - from * size;
  if (from < 0 || length < 0 || bytes < 0 || from * size + bytes > source.byteLength) return null;
  return new Uint8Array(source.buffer, source.byteOffset + from * size, bytes);
}

/**
 * What each buffer holds, whichever target its bytes came through: a buffer's contents belong to the buffer. A call
 * WebGL refuses changes nothing and answers `null` or `false`.
 */
export function bufferContents() {
  let buffers = new WeakMap<object, Contents>();

  const contentsOf = (buffer: object): Contents => {
    let held = buffers.get(buffer);
    if (!held) buffers.set(buffer, held = { size: undefined, bytes: new Uint8Array(0), known: [] });
    return held;
  };
  const fits = ({ size }: Contents, at: number, bytes: number) => at >= 0 && bytes >= 0 && at + bytes <= (size ?? Infinity);

  function put(held: Contents, at: number, bytes: Uint8Array) {
    const end = at + bytes.byteLength;
    if (end > held.bytes.byteLength) {
      const grown = new Uint8Array(Math.max(end, Math.min(held.size ?? Infinity, held.bytes.byteLength * 2)));
      grown.set(held.bytes);
      held.bytes = grown;
    }
    held.bytes.set(bytes, at);
    held.known = including(held.known, at, end);
  }

  /** The bytes `from` to `to` of `held`, zeros where it was allocated and not written. */
  function slice(held: Contents, from: number, to: number): Uint8Array {
    const out = new Uint8Array(to - from);
    out.set(held.bytes.subarray(from, to));
    return out;
  }

  return {
    /** `call`, a `bufferData` or `bufferSubData`, writes `buffer`. */
    write(buffer: object, { name, args }: GLCall): BufferWrite | null {
      const whole = name === 'bufferData';
      const data = (whole ? args[1] : args[2]) as number | ArrayBufferLike | ArrayBufferView | null | undefined;
      if (data === null || data === undefined) return null;
      if (typeof data === 'number') {
        if (!whole || data < 0) return null;
        buffers.set(buffer, { size: data, bytes: new Uint8Array(0), known: including([], 0, data) });
        return { at: 0, bytes: data, whole, floats: undefined };
      }
      const [from, length] = [Number(args[3] ?? 0), Number(args[4] ?? 0)];
      const bytes = sourceBytes(data, from, length);
      const at = whole ? 0 : Number(args[1]);
      if (!bytes || (!whole && !fits(contentsOf(buffer), at, bytes.byteLength))) return null;
      if (whole) buffers.set(buffer, { size: bytes.byteLength, bytes: bytes.slice(), known: including([], 0, bytes.byteLength) });
      else put(contentsOf(buffer), at, bytes);
      return {
        at, bytes: bytes.byteLength, whole,
        floats: isFloats(data) ? data.subarray(from, from + (length || data.length - from)) : undefined,
      };
    },

    /** `size` bytes of `source` from `from` are written to `target` at `at`, with what is known of them. */
    copy(source: object, target: object, from: number, at: number, size: number): boolean {
      const [read, written] = [contentsOf(source), contentsOf(target)];
      if (!fits(read, from, size) || !fits(written, at, size)) return false;
      if (source === target && from < at + size && at < from + size) return false;
      const end = from + size;
      const pieces = read.known.flatMap(([a, b]) => {
        const [start, stop] = [Math.max(a, from), Math.min(b, end)];
        return start < stop ? [{ at: at + start - from, bytes: slice(read, start, stop) }] : [];
      });
      written.known = without(written.known, at, at + size);
      for (const piece of pieces) put(written, piece.at, piece.bytes);
      return true;
    },

    /** The `size` bytes of `buffer` from `at`, `undefined` where any of them is unknown. */
    read(buffer: object, at: number, size: number): Uint8Array | undefined {
      const held = buffers.get(buffer);
      return held?.known.some(([a, b]) => a <= at && at + size <= b) ? slice(held, at, at + size) : undefined;
    },

    remove(buffer: object) { buffers.delete(buffer); },
    lose() { buffers = new WeakMap(); },
  };
}

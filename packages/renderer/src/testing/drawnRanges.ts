import { attributeBytes, type RecordedLayout } from './recordedLayout';

/** Consecutive indices, both ends included. */
export type IndexRun = readonly [first: number, last: number];

/** Whether a draw reads any byte from `from` to before `to`. */
export type ReadsBytes = (from: number, to: number) => boolean;

/**
 * What a draw reads: the vertex indices it takes, in sorted runs with a gap between each (`null` for none,
 * `undefined` where its indices are unknown), and how many instances it draws.
 */
export interface DrawnWindow {
  readonly vertices: readonly IndexRun[] | null | undefined;
  readonly instances: number;
}

const INDEX_ARRAYS: ReadonlyMap<number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor> = new Map<
  number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor
>([[0x1401, Uint8Array], [0x1403, Uint16Array], [0x1405, Uint32Array]]);

/**
 * The indices among `count` of `type` at byte `offset` of `bytes`, less the primitive restart index WebGL 2 always
 * skips; `null` where every one is a restart, and `undefined` where the indices cannot be read (an unknown type, a
 * misaligned offset, or a window past the bytes).
 */
export function indexRuns(bytes: Uint8Array, count: number, type: number, offset: number): DrawnWindow['vertices'] {
  const Indices = INDEX_ARRAYS.get(type);
  if (!Indices) return undefined;
  const size = Indices.BYTES_PER_ELEMENT;
  const start = bytes.byteOffset + offset;
  if (offset < 0 || start % size !== 0 || offset + count * size > bytes.byteLength) return undefined;
  // A typed array over a shared buffer reads as one over a plain one.
  const indices = new Indices(bytes.buffer as ArrayBuffer, start, count).slice().sort();
  const restart = 2 ** (8 * size) - 1;
  const runs: [number, number][] = [];
  for (const index of indices) {
    if (index === restart) break;
    const run = runs.at(-1);
    if (run && index <= run[1] + 1) run[1] = index;
    else runs.push([index, index]);
  }
  return runs.length > 0 ? runs : null;
}

/** Whether an attribute reading `bytes` bytes every `step` from `offset`, at each index in `runs`, reads any byte
 *  from `from` to before `to`. */
function elementsRead(offset: number, step: number, bytes: number, runs: readonly IndexRun[], from: number, to: number): boolean {
  const first = Math.floor((from - offset - bytes) / step) + 1;
  const last = Math.ceil((to - offset) / step) - 1;
  return first <= last && runs.some((run) => run[0] <= last && first <= run[1]);
}

/**
 * Which bytes of `buffer` the enabled attributes of `layout` read in `window`, less the padding between elements; an
 * attribute with a divisor steps by instance. Every byte, where the vertices or an attribute's size are unknown.
 */
export function bytesRead(layout: RecordedLayout, buffer: object, window: DrawnWindow): ReadsBytes {
  if (window.vertices === null) return () => false;
  const attributes: ReadsBytes[] = [];
  for (const [index, pointer] of layout.pointers) {
    if (pointer.buffer !== buffer || !layout.enabled.has(index)) continue;
    const bytes = attributeBytes(pointer);
    const divisor = layout.divisors.get(index) ?? 0;
    const runs = divisor > 0 ? [[0, Math.floor((window.instances - 1) / divisor)] as const] : window.vertices;
    if (bytes === undefined || runs === undefined) return () => true;
    attributes.push((from, to) => elementsRead(pointer.offset, pointer.byteStride || bytes, bytes, runs, from, to));
  }
  return (from, to) => attributes.some((reads) => reads(from, to));
}

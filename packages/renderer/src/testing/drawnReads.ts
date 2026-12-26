import { attributeBytes, type RecordedLayout } from './recordedLayout';

/** The vertices or instances a draw takes an attribute at: a run of them, or those a sorted list names. */
type Elements = { readonly first: number; readonly count: number } | Uint8Array | Uint16Array | Uint32Array;

/** What a draw reads: which vertices, `undefined` where its indices are unknown, and how many instances. */
export interface DrawnWindow {
  readonly vertices: Elements | undefined;
  readonly instances: number;
}

/** One attribute's read of a buffer: `bytes` bytes at `offset + i * step`, for each element `i`. */
export interface AttributeRead {
  readonly offset: number;
  readonly step: number;
  readonly bytes: number;
  readonly elements: Elements;
}

const INDEX_ARRAYS: ReadonlyMap<number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor> = new Map<
  number, Uint8ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor
>([[0x1401, Uint8Array], [0x1403, Uint16Array], [0x1405, Uint32Array]]);

/** The bytes an index of `type` takes, `NaN` for a type the recorder does not know. */
export const indexSize = (type: number): number => INDEX_ARRAYS.get(type)?.BYTES_PER_ELEMENT ?? NaN;

/** Where the first of `sorted` at or past `value` is, its length where none is. */
function lowerBound(sorted: Uint8Array | Uint16Array | Uint32Array, value: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** The vertices that the indices of `type` in `bytes`, an array of its own, name, less the primitive restart index
 *  WebGL 2 always skips. */
export function indexedVertices(bytes: Uint8Array, type: number): Elements | undefined {
  const Indices = INDEX_ARRAYS.get(type);
  if (!Indices) return undefined;
  const sorted = new Indices(bytes.buffer as ArrayBuffer).sort();
  return sorted.subarray(0, lowerBound(sorted, 2 ** (8 * Indices.BYTES_PER_ELEMENT) - 1));
}

/** Whether `elements` has one from `low` to `high`. */
function anyWithin(elements: Elements, low: number, high: number): boolean {
  if ('first' in elements) return Math.max(low, elements.first) <= Math.min(high, elements.first + elements.count - 1);
  const at = lowerBound(elements, low);
  return at < elements.length && elements[at] <= high;
}

/** Whether `read` takes any of the bytes `from` to `to`. */
export const readsAny = ({ offset, step, bytes, elements }: AttributeRead, from: number, to: number): boolean => anyWithin(
  elements, Math.floor((from - offset - bytes) / step) + 1, Math.ceil((to - offset) / step) - 1,
);

/**
 * How the enabled attributes of `layout` read `buffer` in `window`; one with a divisor steps by instance.
 * `undefined` means the whole buffer, where the vertices or an attribute's size are unknown.
 */
export function attributeReads(layout: RecordedLayout, buffer: object, window: DrawnWindow): AttributeRead[] | undefined {
  const { vertices, instances } = window;
  if (vertices && !anyWithin(vertices, 0, Infinity)) return [];
  const reads: AttributeRead[] = [];
  for (const [index, pointer] of layout.pointers) {
    if (pointer.buffer !== buffer || !layout.enabled.has(index)) continue;
    const bytes = attributeBytes(pointer);
    if (bytes === undefined) return undefined;
    const divisor = layout.divisors.get(index) ?? 0;
    const elements = divisor > 0 ? { first: 0, count: Math.floor((instances - 1) / divisor) + 1 } : vertices;
    if (!elements) return undefined;
    reads.push({ offset: pointer.offset, step: pointer.byteStride || bytes, bytes, elements });
  }
  return reads;
}

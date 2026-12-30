/** One attribute's pointer, as `vertexAttribPointer` set it. */
export interface RecordedPointer {
  readonly buffer: object;
  readonly components: number;
  readonly type: number;
  readonly byteStride: number;
  readonly offset: number;
}

/** What a vertex array holds: its attribute pointers, which are enabled, each one's divisor, and its index buffer. */
export interface RecordedLayout {
  readonly pointers: Map<number, RecordedPointer>;
  readonly enabled: Set<number>;
  /** Each attribute's `vertexAttribDivisor`, where it was given one: an attribute with one steps by instance. */
  readonly divisors: Map<number, number>;
  /** What `ELEMENT_ARRAY_BUFFER` is bound to. */
  elements: object | null;
}

/** An attribute as it reads its buffer. */
interface Reader extends RecordedPointer {
  /** 0 where it steps by vertex. */
  readonly divisor: number;
}

/** Floats per vertex, or `null` where the attributes reading a buffer do not settle on one. */
export type RecordedStride = number | null;

const newLayout = (): RecordedLayout => ({ pointers: new Map(), enabled: new Set(), divisors: new Map(), elements: null });

/** The context's vertex arrays: each one's layout, and which is bound. */
export function vertexArrays() {
  let bound: object | null = null;
  let fallback = newLayout();
  const layouts = new Map<object, RecordedLayout>();
  return {
    /** The bound one's layout, or the default one's where none is bound. */
    current: (): RecordedLayout => (bound && layouts.get(bound)) || fallback,
    bound: () => bound,
    all: (): RecordedLayout[] => [fallback, ...layouts.values()],
    bind(vao: object | null) {
      bound = vao;
      if (vao && !layouts.has(vao)) layouts.set(vao, newLayout());
    },
    remove(vao: object) {
      if (bound === vao) bound = null;
      layouts.delete(vao);
    },
    lose() {
      bound = null;
      fallback = newLayout();
      layouts.clear();
    },
  };
}

const COMPONENT_BYTES: ReadonlyMap<number, number> = new Map([
  [0x1400, 1], [0x1401, 1], // BYTE, UNSIGNED_BYTE
  [0x1402, 2], [0x1403, 2], [0x140B, 2], // SHORT, UNSIGNED_SHORT, HALF_FLOAT
  [0x1404, 4], [0x1405, 4], [0x1406, 4], // INT, UNSIGNED_INT, FLOAT
]);
// INT_2_10_10_10_REV and UNSIGNED_INT_2_10_10_10_REV hold every component in four bytes.
const PACKED_TYPES: ReadonlySet<number> = new Set([0x8D9F, 0x8368]);

/** The bytes one element of the attribute takes, or `undefined` for a type the recorder does not know. */
export function attributeBytes({ type, components }: RecordedPointer): number | undefined {
  if (PACKED_TYPES.has(type)) return 4;
  const bytes = COMPONENT_BYTES.get(type);
  return bytes === undefined ? undefined : bytes * components;
}

/** Whether `layout` keeps `buffer` alive, as its index buffer or an attribute's. */
export const holds = ({ pointers, elements }: RecordedLayout, buffer: object): boolean => (
  elements === buffer || [...pointers.values()].some((p) => p.buffer === buffer)
);

/** The attributes of `layout` that read `buffer`, enabled or not. */
const allReaders = ({ pointers, divisors }: RecordedLayout, buffer: object): (Reader & { index: number })[] => (
  [...pointers].flatMap(([index, p]) => (p.buffer === buffer ? [{ ...p, index, divisor: divisors.get(index) ?? 0 }] : []))
);

/** The attributes of `layout` that read `buffer` and are enabled. */
export const enabledReaders = (layout: RecordedLayout, buffer: object): Reader[] => (
  allReaders(layout, buffer).filter(({ index }) => layout.enabled.has(index))
);

/** The attributes of `layout` that read `buffer`: the enabled ones, or all of them where none is enabled yet. */
export function readersOf(layout: RecordedLayout, buffer: object): Reader[] {
  const enabled = enabledReaders(layout, buffer);
  return enabled.length > 0 ? enabled : allReaders(layout, buffer);
}

/** The one stride `readers` all step by, each vertex, or each instance, holding all of them; `null` where some step by
 *  vertex and some by instance, and `undefined` for no readers. */
export function strideOf(readers: readonly Reader[]): RecordedStride | undefined {
  if (new Set(readers.map(({ divisor }) => divisor > 0)).size > 1) return null;
  let stride: number | undefined;
  let from = Infinity, to = -Infinity;
  for (const reader of readers) {
    const bytes = attributeBytes(reader);
    if (bytes === undefined) return null;
    const step = reader.byteStride || bytes;
    if (stride !== undefined && stride !== step) return null;
    stride = step;
    from = Math.min(from, reader.offset);
    to = Math.max(to, reader.offset + bytes);
  }
  if (stride === undefined) return undefined;
  const floats = stride / Float32Array.BYTES_PER_ELEMENT;
  return to - from <= stride && Number.isInteger(floats) ? floats : null;
}

/** The stride a new upload to `buffer` has, and the layout that says so: the `bound` one, else the first of `all`
 *  where every one reading the buffer agrees. */
export function uploadStride(
  buffer: object, bound: RecordedLayout, all: readonly RecordedLayout[],
): { stride: RecordedStride | undefined; layout: RecordedLayout | undefined } {
  const active = strideOf(readersOf(bound, buffer));
  if (active !== undefined) return { stride: active, layout: bound };
  let found: { stride: RecordedStride; layout: RecordedLayout } | undefined;
  for (const layout of all) {
    const stride = strideOf(readersOf(layout, buffer));
    if (stride === undefined) continue;
    if (found && found.stride !== stride) return { stride: null, layout: undefined };
    found ??= { stride, layout };
  }
  return found ?? { stride: undefined, layout: undefined };
}

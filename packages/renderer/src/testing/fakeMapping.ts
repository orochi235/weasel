import { BufferUsage, MapMode } from '../gpu/webgpu/flags';

type Mapping = Pick<GPUBuffer, 'mapState' | 'mapAsync' | 'getMappedRange' | 'unmap'>;

/** One fake buffer's mapping, and what the device does to its bytes besides mapping them. */
export interface FakeBufferStore {
  /** The buffer's mapping methods, for the buffer to take on. */
  readonly mapping: Mapping;
  /** Write `bytes` at `offset` as a queue write does, or say why a real device would refuse it. */
  write(offset: number, bytes: Uint8Array): string | null;
  /** End the buffer: unmap it and let its bytes go, as nothing can read them again. */
  release(): void;
}

type MapState =
  | { readonly kind: 'unmapped' }
  | { readonly kind: 'pending'; abort(): void }
  | {
    readonly kind: 'mapped';
    readonly writes: boolean;
    readonly start: number;
    readonly end: number;
    /** What `getMappedRange` handed out. An `ArrayBuffer` cannot alias part of another, so each is a copy. */
    readonly ranges: { readonly start: number; readonly end: number; readonly bytes: ArrayBuffer }[];
  };

const UNMAPPED: MapState = { kind: 'unmapped' };

const operationError = (message: string): DOMException => new DOMException(message, 'OperationError');

function detach(buffer: ArrayBuffer): void {
  structuredClone(buffer, { transfer: [buffer] });
}

/** Whether `[start, end)` is aligned as WebGPU asks of a map or a mapped range, and lies in `[from, to)`. */
const validRange = (start: number, end: number, from: number, to: number): boolean => (
  start % 8 === 0 && (end - start) % 4 === 0 && start >= from && end >= start && end <= to
);

/**
 * The mapping state of one device's fake buffers, unmapped, pending, or mapped, as WebGPU moves between them.
 * `refusal` says why a map asked for now fails whatever it asks, or `null`; `invalid` raises the validation error of
 * a map that asks what WebGPU does not allow, beside its rejection.
 */
export function fakeMappings(refusal: () => string | null, invalid: (message: string) => void) {
  /** The buffers not unmapped, each with what ends its state. */
  const active = new Map<object, { abortPending(): void; unmap(): void }>();

  const open = (desc: GPUBufferDescriptor, isDestroyed: () => boolean): FakeBufferStore => {
    const { size, usage } = desc;
    let contents = new Uint8Array(size);
    const key = {};
    let state: MapState = UNMAPPED;

    const enter = (next: MapState): void => {
      state = next;
      if (next.kind === 'unmapped') active.delete(key);
      else active.set(key, { abortPending, unmap });
    };
    const abortPending = (): void => {
      if (state.kind !== 'pending') return;
      const { abort } = state;
      enter(UNMAPPED);
      abort();
    };
    const unmap = (): void => {
      abortPending();
      if (state.kind !== 'mapped') return;
      const { ranges, writes } = state;
      enter(UNMAPPED);
      for (const { start, bytes } of ranges) {
        if (writes) contents.set(new Uint8Array(bytes), start);
        detach(bytes);
      }
    };

    /** Why a map of `[offset, offset + length)` for `mode` is invalid now, or `null`. */
    const invalidMap = (mode: GPUMapModeFlags, offset: number, length: number): string | null => {
      if (isDestroyed()) return 'buffer destroyed';
      if (state.kind !== 'unmapped') return `buffer is already ${state.kind}`;
      const allowed = mode === MapMode.READ ? BufferUsage.MAP_READ : mode === MapMode.WRITE ? BufferUsage.MAP_WRITE : 0;
      if ((usage & allowed) === 0) return 'buffer usage does not allow this map mode';
      return validRange(offset, offset + length, 0, size) ? null : 'invalid map range';
    };

    const mapAsync = (mode: GPUMapModeFlags, offset = 0, length = Math.max(0, size - offset)): Promise<undefined> => {
      const refused = refusal();
      if (refused !== null) return Promise.reject(operationError(refused));
      const message = invalidMap(mode, offset, length);
      if (message !== null) {
        invalid(message);
        return Promise.reject(operationError(message));
      }
      return new Promise((resolve, reject) => {
        const pending: MapState = {
          kind: 'pending',
          abort: () => reject(new DOMException('buffer was unmapped before its map resolved', 'AbortError')),
        };
        enter(pending);
        queueMicrotask(() => {
          if (state !== pending) return;
          enter({ kind: 'mapped', writes: mode === MapMode.WRITE, start: offset, end: offset + length, ranges: [] });
          resolve(undefined);
        });
      });
    };

    const getMappedRange = (offset = 0, length = Math.max(0, size - offset)): ArrayBuffer => {
      if (state.kind !== 'mapped') throw operationError(`buffer is ${state.kind}, not mapped`);
      const end = offset + length;
      if (!validRange(offset, end, state.start, state.end)) throw operationError('invalid mapped range');
      if (state.ranges.some((r) => offset < r.end && r.start < end)) throw operationError('mapped ranges overlap');
      const bytes = contents.slice(offset, end).buffer;
      state.ranges.push({ start: offset, end, bytes });
      return bytes;
    };

    if (desc.mappedAtCreation) {
      if (size % 4 !== 0) throw new RangeError('a buffer mapped at creation needs a size that is a multiple of 4');
      enter({ kind: 'mapped', writes: true, start: 0, end: size, ranges: [] });
    }
    const write = (offset: number, bytes: Uint8Array): string | null => {
      if (isDestroyed()) return 'buffer destroyed';
      if ((usage & BufferUsage.COPY_DST) === 0) return 'buffer usage does not allow a queue write';
      if (state.kind !== 'unmapped') return `buffer is ${state.kind}`;
      if (offset % 4 !== 0 || offset + bytes.byteLength > size) return 'invalid write range';
      contents.set(bytes, offset);
      return null;
    };
    const release = (): void => {
      unmap();
      contents = new Uint8Array(0);
    };
    return { mapping: { get mapState() { return state.kind; }, mapAsync, getMappedRange, unmap }, write, release };
  };

  return {
    open,
    /** Losing the device aborts the maps in flight; a buffer already mapped stays readable. */
    abortPending: (): void => { for (const buffer of [...active.values()]) buffer.abortPending(); },
    /** Destroying the device unmaps every buffer. */
    unmapAll: (): void => { for (const buffer of [...active.values()]) buffer.unmap(); },
  };
}

import type { GLCall } from './glRecorder';
import { bytesRead, indexRuns, type DrawnWindow } from './drawnRanges';
import { pendingUploads, type BufferRead, type RecordedUpload } from './pendingUploads';
import { tagOf } from './recordedArg';
import { strideRecord } from './uploadStrides';
import {
  enabledReaders, newLayout, readersOf, strideOf, uploadStride, type RecordedLayout,
} from './recordedLayout';

const ARRAY_BUFFER = 0x8892;
const ELEMENT_ARRAY_BUFFER = 0x8893;

const isFloats = (data: unknown): data is Float32Array => tagOf(data) === '[object Float32Array]';

const uploads = new WeakMap<object, RecordedUpload>();
const draws = new WeakMap<object, RecordedDraw>();

/** A draw that read at least one vertex. */
interface RecordedDraw {
  readonly program: unknown;
  /** What it read of the uploads no earlier draw had, in upload order, less the floats written over first. A float
   *  with any byte left is given whole, as it was uploaded: this lists uploads, not what the buffer now holds. */
  readonly uploads: readonly Float32Array[];
}

/** Where each draw call takes its vertex or index count, and its instance count. */
const DRAW_COUNTS: ReadonlyMap<string, readonly number[]> = new Map([
  ['drawArrays', [2]],
  ['drawElements', [1]],
  ['drawRangeElements', [3]],
  ['drawArraysInstanced', [2, 3]],
  ['drawElementsInstanced', [1, 4]],
]);

/** The bytes `bufferSubData` writes from `source`, its window counted in elements; a length of 0 runs to the end. */
function sourceBytes(source: ArrayBufferLike | ArrayBufferView, from: number, length: number): number {
  const size = 'BYTES_PER_ELEMENT' in source ? Number(source.BYTES_PER_ELEMENT) : 1;
  return length * size || source.byteLength - from * size;
}

/** A copy of the bytes a buffer write takes from `source`, counted as `sourceBytes` counts them. */
function sourceCopy(source: ArrayBufferLike | ArrayBufferView, from: number, length: number): Uint8Array {
  if (!ArrayBuffer.isView(source)) return new Uint8Array(source.slice(0));
  const size = 'BYTES_PER_ELEMENT' in source ? Number(source.BYTES_PER_ELEMENT) : 1;
  const start = source.byteOffset + from * size;
  return new Uint8Array(source.buffer.slice(start, start + sourceBytes(source, from, length)));
}

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): RecordedDraw | undefined => draws.get(call);

/** `inputs` answers the locations a program's last link gave its inputs, `null` where they are unknown. */
export function recordVertexState(inputs: (program: unknown) => ReadonlySet<number> | null = () => null) {
  /** The buffer bound to each target but the element array, which belongs to the vertex array. */
  const bound = new Map<unknown, object | null>();
  /** Buffers bound to ARRAY_BUFFER at some point: a write to one through any target is a vertex upload. */
  let vertexBuffers = new WeakSet<object>();
  let program: unknown = null;
  let vao: object | null = null;
  let defaultLayout = newLayout();
  const layouts = new Map<object, RecordedLayout>();
  const pending = pendingUploads();
  /** What each index buffer holds, where every byte of it was recorded. A log reset keeps it: the buffer does. */
  let indexBytes = new WeakMap<object, Uint8Array>();
  const layout = () => (vao && layouts.get(vao)) || defaultLayout;
  const arrayBuffer = () => bound.get(ARRAY_BUFFER) ?? null;
  /** The buffer a call on `target` reaches. */
  const bufferAt = (target: unknown): object | null => (target === ELEMENT_ARRAY_BUFFER ? layout().elements : bound.get(target) ?? null);

  /** `call` writes `target`, an index buffer or one whose bytes are kept as one. */
  function writeIndices(target: object, { name, args }: GLCall) {
    if (name === 'bufferData') {
      const data = args[1];
      if (typeof data === 'number') indexBytes.set(target, new Uint8Array(data));
      else indexBytes.set(target, sourceCopy(data as ArrayBufferLike | ArrayBufferView, Number(args[3] ?? 0), Number(args[4] ?? 0)));
      return;
    }
    const held = indexBytes.get(target);
    if (!held) return;
    const bytes = sourceCopy(args[2] as ArrayBufferLike | ArrayBufferView, Number(args[3] ?? 0), Number(args[4] ?? 0));
    const at = Number(args[1]);
    if (at >= 0 && at + bytes.byteLength <= held.byteLength) held.set(bytes, at);
  }

  /** The vertices and instances `call` draws, its indices read from the bound index buffer where it holds them. */
  function windowOf({ name, args }: GLCall): DrawnWindow {
    const n = (i: number) => Number(args[i]);
    const indexed = (count: number, type: number, offset: number) => {
      const elements = layout().elements;
      const bytes = elements ? indexBytes.get(elements) : undefined;
      return bytes ? indexRuns(bytes, count, type, offset) : undefined;
    };
    /** The vertices a ranged draw promises to stay within, where its indices are unknown. */
    const ranged = (vertices: DrawnWindow['vertices']): DrawnWindow['vertices'] => (vertices === undefined ? [[n(1), n(2)]] : vertices);
    switch (name) {
      case 'drawArrays': return { vertices: [[n(1), n(1) + n(2) - 1]], instances: 1 };
      case 'drawArraysInstanced': return { vertices: [[n(1), n(1) + n(2) - 1]], instances: n(3) };
      case 'drawElements': return { vertices: indexed(n(1), n(2), n(3)), instances: 1 };
      case 'drawRangeElements': return { vertices: ranged(indexed(n(3), n(4), n(5))), instances: 1 };
      case 'drawElementsInstanced': return { vertices: indexed(n(1), n(2), n(3)), instances: n(4) };
      default: return { vertices: undefined, instances: 1 };
    }
  }

  function setPointer(index: number, components: number, type: number, byteStride: number, offset: number) {
    const buffer = arrayBuffer();
    if (!buffer) return;
    const prior = layout().pointers.get(index)?.buffer;
    layout().pointers.set(index, { buffer, components, type, byteStride, offset });
    for (const handle of new Set([prior ?? buffer, buffer])) pending.restride(handle, layout(), strideOf(readersOf(layout(), handle)));
  }

  function setEnabled(index: number, on: boolean) {
    if (on) layout().enabled.add(index);
    else layout().enabled.delete(index);
    const handle = layout().pointers.get(index)?.buffer;
    if (handle) pending.restride(handle, layout(), strideOf(enabledReaders(layout(), handle)));
  }

  /** `call` writes the vertex buffer `buffer`, `null` where its target has none bound. */
  function write(buffer: object | null, call: GLCall) {
    const { name, args } = call;
    const whole = name === 'bufferData';
    const data = whole ? args[1] : args[2];
    const at = whole ? 0 : Number(args[1]);
    const from = Number(args[3] ?? 0);
    const length = Number(args[4] ?? 0);
    if (buffer) {
      if (whole) pending.cover(buffer, 0, Infinity);
      else pending.cover(buffer, at, at + sourceBytes(data as ArrayBufferLike | ArrayBufferView, from, length));
    }
    if (!isFloats(data)) return;
    const written = data.subarray(from, from + (length || data.length - from));
    if (!buffer) {
      uploads.set(call, { data: written, stride: strideRecord(undefined, undefined) });
      return;
    }
    const { stride, layout: source } = uploadStride(buffer, layout(), [defaultLayout, ...layouts.values()]);
    uploads.set(call, pending.add(buffer, written, at, stride, source));
  }

  /** A buffer write: its contents change whichever target it went through. */
  function writeBuffer(call: GLCall) {
    const target = call.args[0];
    const buffer = bufferAt(target);
    if (buffer && (target === ELEMENT_ARRAY_BUFFER || indexBytes.has(buffer))) writeIndices(buffer, call);
    if (target === ARRAY_BUFFER || (buffer && vertexBuffers.has(buffer))) write(buffer, call);
  }

  /** `copyBufferSubData` writes `size` bytes of the buffer on its write target. */
  function copyBuffer([readTarget, writeTarget, readOffset, writeOffset, size]: readonly unknown[]) {
    const [source, target] = [bufferAt(readTarget), bufferAt(writeTarget)];
    if (!target) return;
    const [from, at, bytes] = [Number(readOffset), Number(writeOffset), Number(size)];
    pending.cover(target, at, at + bytes);
    const held = indexBytes.get(target);
    if (!held) return;
    const copied = source ? indexBytes.get(source) : undefined;
    // Indices copied from bytes never recorded are unknown, and a draw then reads the whole vertex buffer.
    if (copied && from >= 0 && from + bytes <= copied.byteLength && at >= 0 && at + bytes <= held.byteLength) {
      held.set(copied.slice(from, from + bytes), at);
    } else indexBytes.delete(target);
  }

  function draw(call: GLCall) {
    if (DRAW_COUNTS.get(call.name)!.some((i) => Number(call.args[i]) === 0)) return;
    const window = windowOf(call);
    // WebGL fetches an enabled attribute only where the program has an input at its location.
    const read = inputs(program);
    const drawn = read ? { ...layout(), enabled: new Set([...layout().enabled].filter((i) => read.has(i))) } : layout();
    const reads = new Map<object, BufferRead>();
    for (const { buffer: handle } of drawn.pointers.values()) {
      const stride = strideOf(enabledReaders(drawn, handle));
      if (stride !== undefined) reads.set(handle, { stride, reads: bytesRead(drawn, handle, window) });
    }
    draws.set(call, { program, uploads: pending.consume(reads) });
  }

  return {
    /** What `CURRENT_PROGRAM` reads: deleting the program leaves it current. */
    currentProgram: () => program,
    clearLog: pending.clear,
    lose() {
      bound.clear();
      vertexBuffers = new WeakSet();
      program = vao = null;
      defaultLayout = newLayout();
      layouts.clear();
      pending.clear();
      indexBytes = new WeakMap();
    },
    record(call: GLCall) {
      const { name, args } = call;
      switch (name) {
        case 'bindBuffer':
        case 'bindBufferBase':
        case 'bindBufferRange': {
          // bindBufferBase and bindBufferRange bind the target's generic binding as well as an indexed one.
          const handle = (name === 'bindBuffer' ? args[1] : args[2]) as object | null;
          if (args[0] === ELEMENT_ARRAY_BUFFER) layout().elements = handle;
          else bound.set(args[0], handle);
          if (args[0] === ARRAY_BUFFER && handle) vertexBuffers.add(handle);
          break;
        }
        case 'deleteBuffer': {
          // WebGL detaches a deleted buffer from the current bindings only: a vertex array that is not bound keeps
          // it, and what it holds, alive.
          const gone = args[0] as object;
          for (const [target, handle] of bound) if (handle === gone) bound.set(target, null);
          if (layout().elements === gone) layout().elements = null;
          for (const [index, pointer] of layout().pointers) {
            if (pointer.buffer === gone) layout().pointers.delete(index);
          }
          if (![defaultLayout, ...layouts.values()].some((held) => held.elements === gone)) indexBytes.delete(gone);
          break;
        }
        case 'useProgram':
          program = args[0] ?? null;
          break;
        case 'bindVertexArray':
          vao = args[0] as object | null;
          if (vao && !layouts.has(vao)) layouts.set(vao, newLayout());
          break;
        case 'deleteVertexArray':
          if (vao === args[0]) vao = null;
          layouts.delete(args[0] as object);
          break;
        case 'enableVertexAttribArray':
          setEnabled(args[0] as number, true);
          break;
        case 'disableVertexAttribArray':
          setEnabled(args[0] as number, false);
          break;
        case 'vertexAttribDivisor':
          layout().divisors.set(args[0] as number, args[1] as number);
          break;
        case 'vertexAttribPointer':
          setPointer(args[0] as number, args[1] as number, args[2] as number, args[4] as number, args[5] as number);
          break;
        case 'vertexAttribIPointer':
          setPointer(args[0] as number, args[1] as number, args[2] as number, args[3] as number, args[4] as number);
          break;
        case 'bufferData':
        case 'bufferSubData':
          writeBuffer(call);
          break;
        case 'copyBufferSubData':
          copyBuffer(args);
          break;
        default:
          if (DRAW_COUNTS.has(name)) draw(call);
      }
    },
  };
}

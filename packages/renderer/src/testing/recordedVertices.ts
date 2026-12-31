import { bufferContents } from './bufferContents';
import type { GLCall } from './glRecorder';
import { attributeReads, readsVertices, windowOf } from './drawnReads';
import { pendingUploads, type BufferRead, type RecordedUpload } from './pendingUploads';
import {
  enabledReaders, holds, readersOf, strideOf, uploadStride, vertexArrays,
} from './recordedLayout';
import { strideRecord } from './uploadStrides';

const ARRAY_BUFFER = 0x8892;
const ELEMENT_ARRAY_BUFFER = 0x8893;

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

/** Every call that draws. */
export const DRAW_CALLS: readonly string[] = [...DRAW_COUNTS.keys()];

/** Whether `name` called with `args` draws anything: a count of 0 vertices, indices, or instances runs no shader. */
export const drawsAnything = (name: string, args: readonly unknown[]): boolean =>
  !!DRAW_COUNTS.get(name)?.every((i) => Number(args[i]) !== 0);

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): RecordedDraw | undefined => draws.get(call);

/** `inputs` answers the locations a program's last link gave its inputs, `null` where they are unknown. */
export function recordVertexState(inputs: (program: unknown) => ReadonlySet<number> | null = () => null) {
  /** The buffer bound to each target but the element array, which belongs to the vertex array. */
  const bound = new Map<unknown, object | null>();
  /** Buffers bound to ARRAY_BUFFER at some point: floats in one, whatever wrote them, are a vertex upload. */
  let vertexBuffers = new WeakSet<object>();
  let program: unknown = null;
  const arrays = vertexArrays();
  const pending = pendingUploads();
  /** A log reset keeps these: the buffers do. */
  const contents = bufferContents();
  const layout = arrays.current;
  const arrayBuffer = () => bound.get(ARRAY_BUFFER) ?? null;
  /** The buffer a call on `target` reaches. */
  const bufferAt = (target: unknown): object | null => (target === ELEMENT_ARRAY_BUFFER ? layout().elements : bound.get(target) ?? null);

  function setPointer(index: number, components: number, type: number, byteStride: number, offset: number) {
    const buffer = arrayBuffer();
    if (!buffer) return;
    const prior = layout().pointers.get(index)?.buffer;
    layout().pointers.set(index, { buffer, components, type, byteStride, offset });
    for (const handle of new Set([prior ?? buffer, buffer])) {
      pending.restride(handle, { layout: layout(), stride: strideOf(readersOf(layout(), handle)) });
    }
  }

  function setEnabled(index: number, on: boolean) {
    if (on) layout().enabled.add(index);
    else layout().enabled.delete(index);
    const handle = layout().pointers.get(index)?.buffer;
    if (handle) pending.restride(handle, { layout: layout(), stride: strideOf(enabledReaders(layout(), handle)) });
  }

  function setDivisor(index: number, divisor: number) {
    layout().divisors.set(index, divisor);
    const handle = layout().pointers.get(index)?.buffer;
    if (handle) pending.restride(handle, { layout: layout(), stride: strideOf(readersOf(layout(), handle)) });
  }

  /** The stride the recorded layouts give what is written to `buffer` now. */
  const strideNow = (buffer: object) => uploadStride(buffer, layout(), arrays.all());

  /** A buffer write: its contents change whichever target it went through. */
  function writeBuffer(call: GLCall) {
    const buffer = bufferAt(call.args[0]);
    const written = buffer && contents.write(buffer, call);
    if (!written) return;
    const { at, bytes, whole, floats } = written;
    pending.cover(buffer, at, whole ? Infinity : at + bytes);
    if (!floats) return;
    const { stride, layout: source } = strideNow(buffer);
    const upload = { data: floats, stride: strideRecord(stride, source, source && buffer) };
    pending.add(buffer, upload, at, vertexBuffers.has(buffer), () => uploads.set(call, upload));
  }

  /** `copyBufferSubData` writes `size` bytes of the buffer on its write target. */
  function copyBuffer([readTarget, writeTarget, ...window]: readonly unknown[]) {
    const [source, target] = [bufferAt(readTarget), bufferAt(writeTarget)];
    const [from, at, size] = window.map(Number);
    if (!source || !target || !contents.copy(source, target, from, at, size)) return;
    pending.copy(source, target, from, at, size, vertexBuffers.has(target));
    pending.restride(target, strideNow(target));
  }

  /** WebGL detaches a deleted buffer from the current bindings only: a vertex array that is not bound keeps it, and
   *  what it holds, alive. */
  function deleteBuffer(gone: object) {
    for (const [target, handle] of bound) if (handle === gone) bound.set(target, null);
    if (layout().elements === gone) layout().elements = null;
    for (const [index, pointer] of layout().pointers) {
      if (pointer.buffer === gone) layout().pointers.delete(index);
    }
    if (!arrays.all().some((held) => holds(held, gone))) contents.remove(gone);
  }

  function draw(call: GLCall) {
    if (!drawsAnything(call.name, call.args)) return;
    const { elements } = layout();
    const window = windowOf(call, (offset, size) => (elements ? contents.read(elements, offset, size) : undefined));
    if (!readsVertices(window)) return;
    // WebGL fetches an enabled attribute only where the program has an input at its location.
    const read = inputs(program);
    const drawn = read ? { ...layout(), enabled: new Set([...layout().enabled].filter((i) => read.has(i))) } : layout();
    const reads = new Map<object, BufferRead>();
    for (const { buffer: handle } of drawn.pointers.values()) {
      const stride = strideOf(enabledReaders(drawn, handle));
      if (stride !== undefined) reads.set(handle, { stride, attributes: attributeReads(drawn, handle, window) });
    }
    draws.set(call, { program, uploads: pending.consume(reads) });
  }

  return {
    /** What `CURRENT_PROGRAM` reads: deleting the program leaves it current. */
    currentProgram: () => program,
    currentVertexArray: arrays.bound,
    bufferAt,
    clearLog: pending.clear,
    lose() {
      bound.clear();
      vertexBuffers = new WeakSet();
      program = null;
      arrays.lose();
      pending.clear();
      contents.lose();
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
          if (args[0] === ARRAY_BUFFER && handle) {
            vertexBuffers.add(handle);
            pending.listAll(handle);
          }
          break;
        }
        case 'deleteBuffer':
          deleteBuffer(args[0] as object);
          break;
        case 'useProgram':
          program = args[0] ?? null;
          break;
        case 'bindVertexArray':
          arrays.bind(args[0] as object | null);
          break;
        case 'deleteVertexArray':
          arrays.remove(args[0] as object);
          break;
        case 'enableVertexAttribArray':
          setEnabled(args[0] as number, true);
          break;
        case 'disableVertexAttribArray':
          setEnabled(args[0] as number, false);
          break;
        case 'vertexAttribDivisor':
          setDivisor(args[0] as number, args[1] as number);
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

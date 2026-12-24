import type { GLCall } from './glRecorder';
import { pendingUploads, type RecordedUpload } from './pendingUploads';
import { tagOf } from './recordedArg';
import {
  enabledReaders, newLayout, readersOf, strideOf, type RecordedLayout, type RecordedStride,
} from './recordedLayout';

const ARRAY_BUFFER = 0x8892;

const isFloats = (data: unknown): data is Float32Array => tagOf(data) === '[object Float32Array]';

const uploads = new WeakMap<object, RecordedUpload>();
const draws = new WeakMap<object, RecordedDraw>();

/** A draw that read at least one vertex. */
interface RecordedDraw {
  readonly program: unknown;
  /** What it read of the uploads no earlier draw had, in upload order, less what was written over first. */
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

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): RecordedDraw | undefined => draws.get(call);

export function recordVertexState() {
  let buffer: object | null = null;
  let program: unknown = null;
  let vao: object | null = null;
  let defaultLayout = newLayout();
  const layouts = new Map<object, RecordedLayout>();
  const pending = pendingUploads();
  const layout = () => (vao && layouts.get(vao)) || defaultLayout;

  /** The stride a new upload to `handle` has, and the layout that says so: the bound one, else every other that agrees. */
  function uploadStride(handle: object): { stride: RecordedStride | undefined; layout: RecordedLayout | undefined } {
    const active = strideOf(readersOf(layout(), handle));
    if (active !== undefined) return { stride: active, layout: layout() };
    let found: { stride: RecordedStride; layout: RecordedLayout } | undefined;
    for (const candidate of [defaultLayout, ...layouts.values()]) {
      const stride = strideOf(readersOf(candidate, handle));
      if (stride === undefined) continue;
      if (found && found.stride !== stride) return { stride: null, layout: undefined };
      found ??= { stride, layout: candidate };
    }
    return found ?? { stride: undefined, layout: undefined };
  }

  function setPointer(index: number, components: number, type: number, byteStride: number, offset: number) {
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

  function write(call: GLCall) {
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
    const source = buffer ? uploadStride(buffer) : undefined;
    const upload = { data: data.subarray(from, from + (length || data.length - from)), stride: source?.stride };
    uploads.set(call, upload);
    if (buffer) pending.add(buffer, upload, at, source?.layout);
  }

  function draw(call: GLCall) {
    if (DRAW_COUNTS.get(call.name)!.some((i) => Number(call.args[i]) === 0)) return;
    const strides = new Map<object, RecordedStride>();
    for (const { buffer: handle } of layout().pointers.values()) {
      const stride = strideOf(enabledReaders(layout(), handle));
      if (stride !== undefined) strides.set(handle, stride);
    }
    draws.set(call, { program, uploads: pending.consume(strides) });
  }

  return {
    /** What `CURRENT_PROGRAM` reads: deleting the program leaves it current. */
    currentProgram: () => program,
    clearLog: pending.clear,
    lose() {
      buffer = program = vao = null;
      defaultLayout = newLayout();
      layouts.clear();
      pending.clear();
    },
    record(call: GLCall) {
      const { name, args } = call;
      switch (name) {
        case 'bindBuffer':
          if (args[0] === ARRAY_BUFFER) buffer = args[1] as object | null;
          break;
        case 'deleteBuffer':
          if (buffer === args[0]) buffer = null;
          for (const [index, pointer] of layout().pointers) {
            if (pointer.buffer === args[0]) layout().pointers.delete(index);
          }
          pending.drop(args[0] as object);
          break;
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
        case 'vertexAttribPointer':
          setPointer(args[0] as number, args[1] as number, args[2] as number, args[4] as number, args[5] as number);
          break;
        case 'vertexAttribIPointer':
          setPointer(args[0] as number, args[1] as number, args[2] as number, args[3] as number, args[4] as number);
          break;
        case 'bufferData':
        case 'bufferSubData':
          if (args[0] === ARRAY_BUFFER) write(call);
          break;
        default:
          if (DRAW_COUNTS.has(name)) draw(call);
      }
    },
  };
}

import type { GLCall } from './glRecorder';
import { tagOf } from './recordedArg';
import {
  enabledReaders, newLayout, readersOf, strideOf, type RecordedLayout, type RecordedStride,
} from './recordedLayout';

const ARRAY_BUFFER = 0x8892;

const isFloats = (data: unknown): data is Float32Array => tagOf(data) === '[object Float32Array]';

interface RecordedUpload {
  readonly buffer: object | null;
  readonly data: Float32Array;
  stride: RecordedStride | undefined;
}

/** An upload no draw has read yet. */
interface PendingUpload {
  readonly upload: RecordedUpload;
  /** The layout its stride came from. */
  layout: RecordedLayout | undefined;
  /** The one stride that layout has given it, kept while the layout is ambiguous. */
  known: number | undefined;
}

const uploads = new WeakMap<object, RecordedUpload>();
const draws = new WeakMap<object, { program: unknown; buffers: ReadonlyMap<object, RecordedStride> }>();

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): ReturnType<typeof draws.get> => draws.get(call);

export function recordVertexState() {
  let buffer: object | null = null;
  let program: unknown = null;
  let vao: object | null = null;
  let defaultLayout = newLayout();
  const layouts = new Map<object, RecordedLayout>();
  let pending = new WeakMap<object, PendingUpload[]>();
  const layout = () => (vao && layouts.get(vao)) || defaultLayout;

  /** The stride a new upload to `handle` has, and the layout that says so: the bound one, else every other that agrees. */
  function uploadStride(handle: object): Pick<PendingUpload, 'layout'> & { stride: RecordedStride | undefined } {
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

  /** The bound layout now reads `handle` at `stride`. A stride already known gives way only to an ambiguous one:
   *  the setup may be the next upload's, and the draw settles it. */
  function restride(handle: object, stride: RecordedStride | undefined) {
    if (stride === undefined) return;
    for (const entry of pending.get(handle) ?? []) {
      if (entry.upload.stride === undefined) entry.layout = layout();
      else if (entry.layout !== layout()) continue;
      if (stride === null) entry.upload.stride = null;
      else if (entry.known === undefined || entry.known === stride) entry.upload.stride = entry.known = stride;
    }
  }

  function setPointer(index: number, components: number, type: number, byteStride: number, offset: number) {
    if (!buffer) return;
    const prior = layout().pointers.get(index)?.buffer;
    layout().pointers.set(index, { buffer, components, type, byteStride, offset });
    for (const handle of new Set([prior ?? buffer, buffer])) restride(handle, strideOf(readersOf(layout(), handle)));
  }

  function setEnabled(index: number, on: boolean) {
    if (on) layout().enabled.add(index);
    else layout().enabled.delete(index);
    const handle = layout().pointers.get(index)?.buffer;
    if (handle) restride(handle, strideOf(enabledReaders(layout(), handle)));
  }

  return {
    /** What `CURRENT_PROGRAM` reads: deleting the program leaves it current. */
    currentProgram: () => program,
    clearLog() { pending = new WeakMap(); },
    lose() {
      buffer = program = vao = null;
      defaultLayout = newLayout();
      layouts.clear();
      pending = new WeakMap();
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
          pending.delete(args[0] as object);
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
        case 'bufferSubData': {
          if (args[0] !== ARRAY_BUFFER) break;
          const data = name === 'bufferData' ? args[1] : args[2];
          if (!isFloats(data)) break;
          const offset = Number(args[3] ?? 0);
          const length = Number(args[4] ?? 0) || data.length - offset;
          const source = buffer ? uploadStride(buffer) : undefined;
          const upload = { buffer, data: data.subarray(offset, offset + length), stride: source?.stride };
          uploads.set(call, upload);
          if (buffer) {
            const entry = { upload, layout: source?.layout, known: upload.stride ?? undefined };
            pending.set(buffer, [...pending.get(buffer) ?? [], entry]);
          }
          break;
        }
        case 'drawElements':
        case 'drawArrays':
        case 'drawElementsInstanced':
        case 'drawArraysInstanced': {
          const buffers = new Map<object, RecordedStride>();
          for (const { buffer: handle } of layout().pointers.values()) {
            const stride = strideOf(enabledReaders(layout(), handle));
            if (stride === undefined) continue;
            buffers.set(handle, stride);
            for (const { upload } of pending.get(handle) ?? []) upload.stride = stride;
            pending.delete(handle);
          }
          draws.set(call, { program, buffers });
          break;
        }
      }
    },
  };
}

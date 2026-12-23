import type { GLCall } from './glRecorder';

const ARRAY_BUFFER = 0x8892;

type RecordedStride = number | null;

interface RecordedUpload {
  readonly buffer: object | null;
  readonly data: Float32Array;
  stride: RecordedStride | undefined;
}

const uploads = new WeakMap<object, RecordedUpload>();
const draws = new WeakMap<object, { program: unknown; buffers: ReadonlyMap<object, RecordedStride> }>();

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): ReturnType<typeof draws.get> => draws.get(call);

export function recordVertexState() {
  let buffer: object | null = null;
  let program: unknown = null;
  let vao: object | null = null;
  type Layout = { pointers: Map<number, { buffer: object; stride: number }>; enabled: Set<number> };
  const newLayout = (): Layout => ({ pointers: new Map(), enabled: new Set() });
  let defaultLayout = newLayout();
  const layouts = new Map<object, Layout>();
  let pending = new WeakMap<object, RecordedUpload[]>();
  const layout = () => (vao && layouts.get(vao)) || defaultLayout;

  const boundBuffers = (enabledOnly = false) => {
    const buffers = new Map<object, RecordedStride>();
    const { pointers, enabled } = layout();
    for (const [index, { buffer: handle, stride }] of pointers) {
      if (enabledOnly && !enabled.has(index)) continue;
      const prior = buffers.get(handle);
      buffers.set(handle, prior === undefined || prior === stride ? stride : null);
    }
    return buffers;
  };

  function uploadStride(handle: object): RecordedStride | undefined {
    const active = boundBuffers().get(handle);
    if (active !== undefined) return active;
    let stride: RecordedStride | undefined;
    for (const candidate of [defaultLayout, ...layouts.values()]) {
      for (const pointer of candidate.pointers.values()) {
        if (pointer.buffer !== handle) continue;
        if (stride !== undefined && stride !== pointer.stride) return null;
        stride = pointer.stride;
      }
    }
    return stride;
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
          layout().enabled.add(args[0] as number);
          break;
        case 'disableVertexAttribArray':
          layout().enabled.delete(args[0] as number);
          break;
        case 'vertexAttribPointer': {
          if (!buffer) break;
          const stride = (args[4] as number) / Float32Array.BYTES_PER_ELEMENT || (args[1] as number);
          layout().pointers.set(args[0] as number, { buffer, stride });
          const current = boundBuffers().get(buffer);
          for (const upload of pending.get(buffer) ?? []) {
            if (upload.stride === undefined || current === null) upload.stride = current;
          }
          break;
        }
        case 'bufferData':
        case 'bufferSubData': {
          if (args[0] !== ARRAY_BUFFER) break;
          const data = name === 'bufferData' ? args[1] : args[2];
          if (!(data instanceof Float32Array)) break;
          const offset = Number(args[3] ?? 0);
          const length = Number(args[4] ?? 0) || data.length - offset;
          const upload = { buffer, data: data.subarray(offset, offset + length), stride: buffer ? uploadStride(buffer) : undefined };
          uploads.set(call, upload);
          if (buffer) {
            const prior = pending.get(buffer);
            if (prior) prior.push(upload);
            else pending.set(buffer, [upload]);
          }
          break;
        }
        case 'drawElements':
        case 'drawArrays':
        case 'drawElementsInstanced':
        case 'drawArraysInstanced': {
          const buffers = boundBuffers(true);
          for (const [handle, stride] of buffers) {
            for (const upload of pending.get(handle) ?? []) upload.stride = stride;
            pending.delete(handle);
          }
          draws.set(call, { program, buffers });
          break;
        }
      }
    },
  };
}

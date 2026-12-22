import type { GLCall } from './glRecorder';

const ARRAY_BUFFER = 0x8892;

interface RecordedUpload {
  readonly buffer: object | null;
  readonly data: Float32Array;
  stride: number | undefined;
}

const uploads = new WeakMap<object, RecordedUpload>();
const draws = new WeakMap<object, { program: unknown; buffers: ReadonlyMap<object, number> }>();

export const recordedUpload = (call: object): RecordedUpload | undefined => uploads.get(call);
export const recordedDraw = (call: object): ReturnType<typeof draws.get> => draws.get(call);

export function recordVertexState() {
  let buffer: object | null = null;
  let program: unknown = null;
  let vao: object | null = null;
  const defaultLayout = new Map<number, { buffer: object; stride: number }>();
  const layouts = new WeakMap<object, typeof defaultLayout>();
  let pending = new WeakMap<object, RecordedUpload[]>();
  const layout = () => (vao && layouts.get(vao)) || defaultLayout;

  const boundBuffers = () => {
    const buffers = new Map<object, number>();
    for (const attribute of layout().values()) buffers.set(attribute.buffer, attribute.stride);
    return buffers;
  };

  return {
    clearLog() { pending = new WeakMap(); },
    record(call: GLCall) {
      const { name, args } = call;
      switch (name) {
        case 'bindBuffer':
          if (args[0] === ARRAY_BUFFER) buffer = args[1] as object | null;
          break;
        case 'deleteBuffer':
          if (buffer === args[0]) buffer = null;
          break;
        case 'useProgram':
          program = args[0];
          break;
        case 'bindVertexArray':
          vao = args[0] as object | null;
          if (vao && !layouts.has(vao)) layouts.set(vao, new Map());
          break;
        case 'deleteVertexArray':
          if (vao === args[0]) vao = null;
          layouts.delete(args[0] as object);
          break;
        case 'vertexAttribPointer': {
          if (!buffer) break;
          const stride = (args[4] as number) / Float32Array.BYTES_PER_ELEMENT || (args[1] as number);
          layout().set(args[0] as number, { buffer, stride });
          for (const upload of pending.get(buffer) ?? []) upload.stride ??= boundBuffers().get(buffer);
          break;
        }
        case 'bufferData':
        case 'bufferSubData': {
          if (args[0] !== ARRAY_BUFFER) break;
          const data = name === 'bufferData' ? args[1] : args[2];
          if (!(data instanceof Float32Array)) break;
          const offset = Number(args[3] ?? 0);
          const length = Number(args[4] ?? 0) || data.length - offset;
          const upload = { buffer, data: data.subarray(offset, offset + length), stride: buffer ? boundBuffers().get(buffer) : undefined };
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
          const buffers = boundBuffers();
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

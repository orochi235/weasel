import type { GLRecorder } from './glRecorder';
import { recordedUpload } from './recordedVertices';

/** One vertex buffer upload. */
export interface VertexUpload {
  /** Floats per vertex. */
  stride: number;
  data: Float32Array;
}

/** Reads vertex uploads out of a recorder, with the layout recorded by the context. */
export interface UploadTracker {
  /** Every vertex upload recorded since the last `recorder.reset()`. */
  uploads(): VertexUpload[];
}

/** A tracker over `recorder`. */
export function createUploadTracker(recorder: GLRecorder): UploadTracker {
  return {
    uploads() {
      return recorder.calls.flatMap((call) => {
        const upload = recordedUpload(call);
        if (!upload) return [];
        if (upload.stride === undefined) {
          throw new Error('vertexUploads: no vertexAttribPointer was recorded for the uploaded buffer.');
        }
        if (upload.stride === null) throw new Error('vertexUploads: ambiguous vertex stride for the uploaded buffer.');
        return [{ stride: upload.stride, data: new Float32Array(upload.data) }];
      });
    },
  };
}

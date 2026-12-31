/**
 * Helpers for reading vertex buffer uploads from a recorded WebGL context.
 *
 * @packageDocumentation
 */

import type { GLRecorder } from './glRecorder';
import { recordedUpload } from './recordedVertices';
import { currentStride } from './uploadStrides';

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
        const stride = currentStride(upload.stride);
        if (stride === undefined) {
          throw new Error('vertexUploads: no vertexAttribPointer was recorded for the uploaded buffer.');
        }
        if (stride === null) throw new Error('vertexUploads: ambiguous vertex stride for the uploaded buffer.');
        return [{ stride, data: new Float32Array(upload.data) }];
      });
    },
  };
}

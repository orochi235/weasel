import type { ReadsBytes } from './drawnRanges';
import type { RecordedLayout, RecordedStride } from './recordedLayout';
import { restride, strideRecord, unsettledStrides, type StrideRecord } from './uploadStrides';

const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;

export interface RecordedUpload {
  readonly data: Float32Array;
  readonly stride: StrideRecord;
}

/** Bytes of a buffer, from the first to past the last, that still hold what an upload wrote there. */
interface Piece {
  readonly from: number;
  readonly to: number;
}

/** How a draw reads one buffer: at what stride, and which bytes of it. */
export interface BufferRead {
  readonly stride: RecordedStride;
  readonly reads: ReadsBytes;
}

interface PendingUpload {
  readonly upload: RecordedUpload;
  readonly order: number;
  /** The byte of the buffer it was written at. */
  readonly at: number;
  /** What is left of it, in order. Never empty: an upload with nothing left is no longer pending. */
  pieces: Piece[];
}

/** What is left of `piece` once bytes `from` to `to` are written over. */
function uncovered(piece: Piece, from: number, to: number): Piece[] {
  if (to <= from || to <= piece.from || from >= piece.to) return [piece];
  return [{ from: piece.from, to: from }, { from: to, to: piece.to }].filter((p) => p.from < p.to);
}

/** Each run of an upload's floats that have a byte left, as they were uploaded. */
function floatsLeft({ upload: { data }, at, pieces }: PendingUpload): Float32Array[] {
  const runs: [first: number, end: number][] = [];
  for (const { from, to } of pieces) {
    const first = Math.floor((from - at) / FLOAT_BYTES);
    const end = Math.ceil((to - at) / FLOAT_BYTES);
    const run = runs.at(-1);
    if (run && first <= run[1]) run[1] = end;
    else runs.push([first, end]);
  }
  return runs.map(([first, end]) => data.subarray(first, end));
}

/** The uploads each buffer holds that no draw has read yet, and the strides of those with nothing left to read. */
export function pendingUploads() {
  let pending = new WeakMap<object, PendingUpload[]>();
  const gone = unsettledStrides();
  let order = 0;
  const keep = (buffer: object, entries: PendingUpload[]) => {
    if (entries.length > 0) pending.set(buffer, entries);
    else pending.delete(buffer);
  };

  return {
    clear() {
      pending = new WeakMap();
      gone.clear();
    },

    /** Record `data`, written at byte `at` of `buffer`, its stride as `layout` gives it. */
    add(buffer: object, data: Float32Array, at: number, stride: RecordedStride | undefined, layout: RecordedLayout | undefined): RecordedUpload {
      const upload = { data, stride: strideRecord(stride, layout) };
      if (data.length === 0) gone.add(buffer, [upload.stride]);
      else keep(buffer, [...pending.get(buffer) ?? [], { upload, order: order++, at, pieces: [{ from: at, to: at + data.byteLength }] }]);
      return upload;
    },

    /** Bytes `from` to `to` of `buffer` are written over. */
    cover(buffer: object, from: number, to: number) {
      gone.written(buffer);
      const emptied: StrideRecord[] = [];
      const left = (pending.get(buffer) ?? []).filter((entry) => {
        entry.pieces = entry.pieces.flatMap((piece) => uncovered(piece, from, to));
        if (entry.pieces.length > 0) return true;
        if (typeof entry.upload.stride.stride !== 'number') emptied.push(entry.upload.stride);
        return false;
      });
      keep(buffer, left);
      gone.add(buffer, emptied);
    },

    /** `layout` now reads `buffer` at `stride`. */
    restride(buffer: object, layout: RecordedLayout, stride: RecordedStride | undefined) {
      if (stride === undefined) return;
      for (const { upload } of pending.get(buffer) ?? []) restride(upload.stride, layout, stride);
      gone.restride(buffer, layout, stride);
    },

    /** Take what a draw reading each buffer consumes, in the order it was uploaded: every upload with a piece
     *  holding a byte it reads, whole, given the stride it reads at. The rest stay, their strides untouched. */
    consume(buffers: ReadonlyMap<object, BufferRead>): Float32Array[] {
      const read: PendingUpload[] = [];
      for (const [buffer, { stride, reads }] of buffers) {
        const left: PendingUpload[] = [];
        for (const entry of pending.get(buffer) ?? []) {
          if (!entry.pieces.some(({ from, to }) => reads(from, to))) {
            left.push(entry);
            continue;
          }
          entry.upload.stride.stride = stride;
          read.push(entry);
        }
        keep(buffer, left);
      }
      return read.sort((a, b) => a.order - b.order).flatMap(floatsLeft);
    },
  };
}

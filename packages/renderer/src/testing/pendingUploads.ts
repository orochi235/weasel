import type { ByteRange } from './drawnRanges';
import type { RecordedLayout, RecordedStride } from './recordedLayout';

const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;

export interface RecordedUpload {
  readonly data: Float32Array;
  stride: RecordedStride | undefined;
}

/** Floats an upload wrote that are still in its buffer, and the byte they start at. */
interface Piece {
  readonly at: number;
  readonly data: Float32Array;
}

/** How a draw reads one buffer: at what stride, and which bytes of it, `undefined` for all of them. */
export interface BufferRead {
  readonly stride: RecordedStride;
  readonly ranges: readonly ByteRange[] | undefined;
}

/** Whether any of `pieces` lies in any of `ranges`. */
const piecesIn = (pieces: readonly Piece[], ranges: readonly ByteRange[]): boolean => pieces.some(
  ({ at, data }) => ranges.some(([from, to]) => at < to && from < at + data.byteLength),
);

interface PendingUpload {
  readonly upload: RecordedUpload;
  readonly order: number;
  /** The layout its stride came from. */
  layout: RecordedLayout | undefined;
  /** The one stride that layout has given it, kept while the layout is ambiguous. */
  known: number | undefined;
  pieces: Piece[];
}

/** What is left of `piece` once bytes `from` to `to` are written over. */
function uncovered(piece: Piece, from: number, to: number): Piece[] {
  const { at, data } = piece;
  if (to <= from || to <= at || from >= at + data.byteLength) return [piece];
  const head = Math.max(0, Math.floor((from - at) / FLOAT_BYTES));
  const tail = Math.min(data.length, Math.ceil((to - at) / FLOAT_BYTES));
  return [
    { at, data: data.subarray(0, head) },
    { at: at + tail * FLOAT_BYTES, data: data.subarray(tail) },
  ].filter((p) => p.data.length > 0);
}

/** The uploads each buffer holds that no draw has read yet. */
export function pendingUploads() {
  let pending = new WeakMap<object, PendingUpload[]>();
  let order = 0;

  return {
    clear() { pending = new WeakMap(); },
    drop(buffer: object) { pending.delete(buffer); },

    add(buffer: object, upload: RecordedUpload, at: number, layout: RecordedLayout | undefined) {
      const entry = { upload, order: order++, layout, known: upload.stride ?? undefined, pieces: [{ at, data: upload.data }] };
      pending.set(buffer, [...pending.get(buffer) ?? [], entry]);
    },

    /** Bytes `from` to `to` of `buffer` are written over. An upload with nothing left stays only while its stride is
     *  unsettled, which a later pointer or enable can still settle: no draw reads it. */
    cover(buffer: object, from: number, to: number) {
      const entries = pending.get(buffer);
      if (!entries) return;
      for (const entry of entries) entry.pieces = entry.pieces.flatMap((piece) => uncovered(piece, from, to));
      pending.set(buffer, entries.filter((e) => e.pieces.length > 0 || typeof e.upload.stride !== 'number'));
    },

    /** `layout` now reads `buffer` at `stride`. A stride already known gives way only to an ambiguous one: the setup
     *  may be the next upload's, and the draw settles it. */
    restride(buffer: object, layout: RecordedLayout, stride: RecordedStride | undefined) {
      if (stride === undefined) return;
      for (const entry of pending.get(buffer) ?? []) {
        if (entry.upload.stride === undefined) entry.layout = layout;
        else if (entry.layout !== layout) continue;
        if (stride === null) entry.upload.stride = null;
        else if (entry.known === undefined || entry.known === stride) entry.upload.stride = entry.known = stride;
      }
    },

    /** Take what a draw reading each buffer consumes, in the order it was uploaded: every upload with any piece
     *  left in the bytes it reads (any piece at all where those bytes are unknown), whole, given the stride it reads
     *  at. The rest stay, their strides untouched. */
    consume(reads: ReadonlyMap<object, BufferRead>): Float32Array[] {
      const read: PendingUpload[] = [];
      for (const [buffer, { stride, ranges }] of reads) {
        const left: PendingUpload[] = [];
        for (const entry of pending.get(buffer) ?? []) {
          if (entry.pieces.length === 0 || (ranges && !piecesIn(entry.pieces, ranges))) {
            left.push(entry);
            continue;
          }
          entry.upload.stride = stride;
          read.push(entry);
        }
        if (left.length > 0) pending.set(buffer, left);
        else pending.delete(buffer);
      }
      return read.sort((a, b) => a.order - b.order).flatMap((entry) => entry.pieces.map((piece) => piece.data));
    },
  };
}

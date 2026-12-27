import { readsAny, type AttributeRead } from './drawnReads';
import type { RecordedLayout, RecordedStride } from './recordedLayout';
import { own, restride, sameStride, type StrideRecord } from './uploadStrides';

const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;

export interface RecordedUpload {
  readonly data: Float32Array;
  readonly stride: StrideRecord;
}

/** Bytes `from` to `to` of an upload, still in a buffer at byte `at`. Bytes, not floats: a float keeps what a smaller
 *  write left of it. */
interface Piece {
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

/** How a draw reads one buffer: at what stride, and by which attributes, `undefined` where it may read any byte. */
export interface BufferRead {
  readonly stride: RecordedStride;
  readonly attributes: readonly AttributeRead[] | undefined;
}

/** The stride a layout gives one buffer. */
export interface LayoutStride {
  readonly stride: RecordedStride | undefined;
  readonly layout: RecordedLayout | undefined;
}

interface PendingUpload {
  readonly upload: RecordedUpload;
  readonly order: number;
  /** Lists it as a vertex upload, once a buffer that has been a vertex buffer holds any of it. */
  readonly list: () => void;
  listed: boolean;
  /** Whether a draw has read it, through any buffer holding it. */
  read: boolean;
}

/** What one buffer holds of an upload. */
interface Held {
  readonly entry: PendingUpload;
  readonly pieces: readonly Piece[];
}

const endOf = ({ at, from, to }: Piece): number => at + to - from;

/** Whether any of `attributes` reads any of `pieces`. */
const readsPieces = (attributes: readonly AttributeRead[], pieces: readonly Piece[]): boolean => pieces.some(
  (piece) => attributes.some((read) => readsAny(read, piece.at, endOf(piece))),
);

/** What is left of `piece` once bytes `from` to `to` are written over. */
function uncovered(piece: Piece, from: number, to: number): Piece[] {
  if (to <= from || to <= piece.at || from >= endOf(piece)) return [piece];
  const head = piece.from + (from - piece.at);
  const tail = piece.from + (to - piece.at);
  return [
    { at: piece.at, from: piece.from, to: head },
    { at: piece.at + (tail - piece.from), from: tail, to: piece.to },
  ].filter((p) => p.from < p.to);
}

/** The bytes of `piece` that lie in bytes `from` to `to`, moved by `by` bytes. */
function moved(piece: Piece, from: number, to: number, by: number): Piece[] {
  const first = piece.from + Math.max(0, from - piece.at);
  const last = Math.min(piece.to, piece.from + (to - piece.at));
  return first < last ? [{ at: piece.at + (first - piece.from) + by, from: first, to: last }] : [];
}

/** The floats of `data` with a byte that any of `pieces` names, each once and in order, a run to an array. */
function floatsOf(data: Float32Array, pieces: readonly Piece[]): Float32Array[] {
  const runs: { from: number; to: number }[] = [];
  for (const piece of [...pieces].sort((a, b) => a.from - b.from)) {
    const [from, to] = [Math.floor(piece.from / FLOAT_BYTES), Math.ceil(piece.to / FLOAT_BYTES)];
    const last = runs.at(-1);
    if (last && from <= last.to) last.to = Math.max(last.to, to);
    else runs.push({ from, to });
  }
  return runs.map(({ from, to }) => data.subarray(from, to));
}

/** The uploads each buffer holds that no draw has read yet. One copied to a second buffer is one upload in both. */
export function pendingUploads() {
  let pending = new WeakMap<object, Held[]>();
  let order = 0;

  const heldBy = (buffer: object) => (pending.get(buffer) ?? []).filter(({ entry }) => !entry.read);

  /** `buffer` holds `held`: one with nothing left stays only while it is listed with its stride unsettled, which a
   *  later pointer or enable can still settle. No draw reads it, so of those that would settle alike one stands for
   *  the rest, and a frame's cost stays the same however many were written over undrawn. */
  function hold(buffer: object, held: readonly Held[]) {
    const kept: Held[] = [];
    const spent: StrideRecord[] = [];
    for (const item of held) {
      const { entry, pieces } = item;
      if (pieces.length > 0) {
        kept.push(item);
        continue;
      }
      const record = own(entry.upload.stride);
      if (!entry.listed || typeof record.stride === 'number') continue;
      const same = spent.find((other) => sameStride(other, record));
      if (same) {
        record.mergedInto = same;
        continue;
      }
      spent.push(record);
      kept.push(item);
    }
    if (kept.length > 0) pending.set(buffer, kept);
    else pending.delete(buffer);
  }

  function list({ entry, pieces }: Held) {
    if (entry.listed || pieces.length === 0) return;
    entry.listed = true;
    entry.list();
  }

  function cover(buffer: object, from: number, to: number) {
    hold(buffer, heldBy(buffer).map(({ entry, pieces }) => ({ entry, pieces: pieces.flatMap((piece) => uncovered(piece, from, to)) })));
  }

  return {
    clear() { pending = new WeakMap(); },

    /** Bytes `from` to `to` of `buffer` are written over. */
    cover,

    /** `buffer` takes `upload` at byte `at`. `list` lists it as a vertex upload: now where `vertex` says the buffer
     *  has been one, else once a buffer that has been holds any of it. */
    add(buffer: object, upload: RecordedUpload, at: number, vertex: boolean, listUpload: () => void) {
      const entry: PendingUpload = { upload, order: order++, list: listUpload, listed: vertex, read: false };
      if (vertex) listUpload();
      const pieces = upload.data.length > 0 ? [{ at, from: 0, to: upload.data.byteLength }] : [];
      hold(buffer, [...heldBy(buffer), { entry, pieces }]);
    },

    /** `buffer` becomes a vertex buffer: every upload it holds is one. */
    listAll(buffer: object) { heldBy(buffer).forEach(list); },

    /** `size` bytes of `source` from `from` are copied over those of `target` at `at`, `vertex` where that has been a
     *  vertex buffer. */
    copy(source: object, target: object, from: number, at: number, size: number, vertex: boolean) {
      const copied = heldBy(source).flatMap(({ entry, pieces }) => {
        const taken = pieces.flatMap((piece) => moved(piece, from, from + size, at - from));
        return taken.length > 0 ? [{ entry, pieces: taken }] : [];
      });
      cover(target, at, at + size);
      const held = new Map(heldBy(target).map(({ entry, pieces }) => [entry, pieces]));
      for (const { entry, pieces } of copied) held.set(entry, [...held.get(entry) ?? [], ...pieces]);
      const all = [...held].map(([entry, pieces]) => ({ entry, pieces }));
      if (vertex) all.forEach(list);
      hold(target, all);
    },

    /** `layout` now reads `buffer` at `stride`. */
    restride(buffer: object, { layout, stride }: LayoutStride) {
      if (stride === undefined) return;
      for (const { entry } of heldBy(buffer)) restride(own(entry.upload.stride), buffer, layout, stride);
    },

    /** Take what a draw reading each buffer consumes, in the order it was uploaded: every upload with any byte
     *  left in those it reads (any byte at all where those are unknown), with all those buffers hold of it, given
     *  the stride it reads at. The rest stay, their strides untouched. */
    consume(reads: ReadonlyMap<object, BufferRead>): Float32Array[] {
      const taken = new Map<PendingUpload, { stride: RecordedStride; pieces: Piece[] }>();
      for (const [buffer, { stride, attributes }] of reads) {
        for (const { entry, pieces } of heldBy(buffer)) {
          if (pieces.length === 0 || (attributes && !readsPieces(attributes, pieces))) continue;
          const found = taken.get(entry);
          taken.set(entry, {
            stride: found && found.stride !== stride ? null : stride, pieces: [...found?.pieces ?? [], ...pieces],
          });
        }
      }
      for (const [entry, { stride }] of taken) {
        entry.read = true;
        own(entry.upload.stride).stride = stride;
      }
      for (const buffer of reads.keys()) hold(buffer, heldBy(buffer));
      return [...taken].sort(([a], [b]) => a.order - b.order)
        .flatMap(([{ upload }, { pieces }]) => floatsOf(upload.data, pieces));
    },
  };
}

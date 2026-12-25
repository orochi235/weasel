/**
 * Where a face's bytes come from. A URL is fetched; a buffer or blob is used
 * as-is; a thunk is called at first use.
 */
export type OutlineSource =
  | string
  | ArrayBuffer
  | Blob
  | (() => ArrayBuffer | Blob | Promise<ArrayBuffer | Blob>);

/** The bytes an outline source names: a URL fetched, a thunk called, a blob read. */
export async function readSource(source: OutlineSource): Promise<ArrayBuffer> {
  const resolved = typeof source === 'function' ? await source() : source;
  if (typeof resolved === 'string') {
    const res = await fetch(resolved);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${resolved}`);
    return res.arrayBuffer();
  }
  if (isArrayBuffer(resolved)) return resolved;
  return resolved.arrayBuffer();
}

/** Bytes from any realm: an iframe's, or Node's beside jsdom's, fail `instanceof ArrayBuffer`. */
export const isArrayBuffer = (x: unknown): x is ArrayBuffer =>
  Object.prototype.toString.call(x) === '[object ArrayBuffer]';

/** Where {@link readShared} keeps one read for every caller until a load takes it. */
export interface SharedRead {
  source: OutlineSource;
  /** The read in flight or settled, dropped when it fails. */
  read: Promise<ArrayBuffer> | null;
  /** The load has taken its bytes, so a later read is not kept. */
  readTaken: boolean;
}

/** `holder`'s bytes, read once and shared until the load takes them; after that each caller reads afresh. */
export function readShared(holder: SharedRead): Promise<ArrayBuffer> {
  if (holder.readTaken) return readSource(holder.source);
  if (holder.read) return holder.read;
  // Held before the source runs, so one that asks for its own face joins this read.
  let follow!: (bytes: Promise<ArrayBuffer>) => void;
  const read = new Promise<ArrayBuffer>((r) => { follow = r; });
  read.catch(() => { if (holder.read === read) holder.read = null; });
  holder.read = read;
  follow(readSource(holder.source));
  return read;
}

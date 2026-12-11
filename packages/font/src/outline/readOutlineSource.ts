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

/** Recording persistence helpers.
 *
 *  `serializeRecording` produces a gzipped Blob suitable for download;
 *  `deserializeRecording` parses either a gzipped or plain-JSON file back
 *  into a `Recording`. Gzip ratio on real recordings is ~5-10× thanks to
 *  the highly-repetitive structure (same event keys, mostly small ints).
 *
 *  Magic-byte sniffing on load keeps pre-gzip recordings playable.
 */

import type { RecordedEvent, Recording } from './recorder';

const EVENT_TYPES: ReadonlySet<unknown> = new Set<RecordedEvent['type']>([
  'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown', 'keyup',
]);

const TARGETS: ReadonlySet<unknown> = new Set<RecordedEvent['target']>(['canvas', 'document', 'other']);
const NUMBER_FIELDS = [
  'button', 'buttons', 'deltaX', 'deltaY', 'deltaMode', 'm', 'pointerId', 'pressure', 'tiltX', 'tiltY', 'twist',
] as const satisfies readonly (keyof RecordedEvent)[];
const STRING_FIELDS = ['key', 'code', 'pointerType'] as const satisfies readonly (keyof RecordedEvent)[];
const BOOLEAN_FIELDS = ['repeat', 'isPrimary'] as const satisfies readonly (keyof RecordedEvent)[];

/** What keeps `e` from being an event replay can dispatch as recorded, or null for nothing. */
function eventFault(e: unknown): string | null {
  if (!isObject(e)) return 'is not an object';
  const ev = e as Partial<Record<keyof RecordedEvent, unknown>>;
  if (!EVENT_TYPES.has(ev.type)) return 'is not a pointer, wheel or key event';
  if (!Number.isFinite(ev.t)) return 'has no time';
  if (!TARGETS.has(ev.target)) return 'has no target';
  const located = ev.type !== 'keydown' && ev.type !== 'keyup';
  if (located && !(Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY))) return 'has no position';
  if (!located && typeof ev.key !== 'string') return 'has no key';
  const number = NUMBER_FIELDS.find((k) => ev[k] !== undefined && !Number.isFinite(ev[k]));
  if (number) return `has a ${number} that is not a number`;
  const string = STRING_FIELDS.find((k) => ev[k] !== undefined && typeof ev[k] !== 'string');
  if (string) return `has a ${string} that is not text`;
  const flag = BOOLEAN_FIELDS.find((k) => ev[k] !== undefined && typeof ev[k] !== 'boolean');
  return flag ? `has a ${flag} that is not true or false` : null;
}

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Whether `s` is a baseline replay can restore: none, or a version 2 snapshot holding a scene and a view, and
 *  a tool's id if it names one. The scene and view are the host's, of any JSON shape, and its restore checks them. */
const isSceneSnapshot = (s: unknown): boolean => {
  if (s === null) return true;
  if (!isObject(s)) return false;
  const b = s as { version?: unknown; scene?: unknown; view?: unknown; tool?: unknown };
  return b.version === 2 && 'scene' in b && 'view' in b && (b.tool === undefined || typeof b.tool === 'string');
};

/** Whether `o` is a canvas origin: a finite `left` and `top`. */
const isOrigin = (o: unknown): boolean =>
  isObject(o) && Number.isFinite((o as { left?: unknown }).left) && Number.isFinite((o as { top?: unknown }).top);

/** RFC 1952 gzip identification: every gzip stream starts with these bytes. */
const GZIP_MAGIC_0 = 0x1f;
const GZIP_MAGIC_1 = 0x8b;

/** Filename suffix for a gzipped recording. Plain `.json` is still readable on load. */
export const RECORDING_EXTENSION = 'json.gz';

const hasCompressionStream = (): boolean =>
  typeof CompressionStream !== 'undefined';

const hasDecompressionStream = (): boolean =>
  typeof DecompressionStream !== 'undefined';

/** Read a user-supplied Blob's bytes via FileReader. Avoids `Blob.arrayBuffer()`
 *  and `Blob.stream()` (which jsdom doesn't expose). Used on the deserialize side
 *  where the input is a real DOM Blob (e.g. from `<input type="file">`), so
 *  FileReader accepts it cleanly across both browsers and jsdom. */
function blobToBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/** Push bytes through a Compression/DecompressionStream, returning the
 *  collected output. Writing and reading are concurrent so we don't
 *  deadlock on streams whose internal queue limit is smaller than the
 *  input. */
async function pumpThrough(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const writeAndClose = (async () => {
    // TS 5.7's lib.dom types parameterize Uint8Array on its underlying
    // ArrayBuffer kind, so TextEncoder-produced bytes (Uint8Array<ArrayBuffer>)
    // and arbitrary Uint8Array (Uint8Array<ArrayBufferLike>) don't match
    // structurally even though both work at runtime. Casting at the
    // boundary keeps callers from leaking that detail.
    await writer.write(bytes as unknown as BufferSource);
    await writer.close();
  })();
  // Both awaited together: a corrupt stream rejects each, and the write's would otherwise go unhandled.
  const [out] = await Promise.all([new Response(stream.readable).arrayBuffer(), writeAndClose]);
  return new Uint8Array(out);
}

/** Serialize a recording to a Blob. Returns a gzipped blob when the
 *  browser supports `CompressionStream` (all evergreen browsers); falls
 *  back to plain JSON otherwise. The `type` field of the returned blob
 *  is `'application/gzip'` for the compressed path and
 *  `'application/json'` for the fallback so callers can choose an
 *  appropriate `download` filename. */
export async function serializeRecording(rec: Recording): Promise<Blob> {
  const json = JSON.stringify(rec);
  if (!hasCompressionStream()) {
    return new Blob([json], { type: 'application/json' });
  }
  const compressed = await pumpThrough(
    new TextEncoder().encode(json),
    new CompressionStream('gzip'),
  );
  return new Blob([compressed as BlobPart], { type: 'application/gzip' });
}

/** Parse a recording Blob (or File from an `<input type="file">`) back
 *  into a `Recording`. Sniffs the gzip magic bytes; falls through to
 *  plain JSON parsing when the magic isn't present, so recordings saved
 *  before gzip rolled out still load. Rejects a file that is not a
 *  recording, saying what it lacks. */
export async function deserializeRecording(blob: Blob): Promise<Recording> {
  const bytes = await blobToBytes(blob);
  const isGzipped =
    bytes.length >= 2 && bytes[0] === GZIP_MAGIC_0 && bytes[1] === GZIP_MAGIC_1;
  if (isGzipped) {
    if (!hasDecompressionStream()) {
      throw new Error(
        'Gzipped recording but the browser lacks DecompressionStream support.',
      );
    }
    const decompressed = await pumpThrough(bytes, new DecompressionStream('gzip'));
    return asRecording(new TextDecoder().decode(decompressed));
  }
  return asRecording(new TextDecoder().decode(bytes));
}

/** `text` read as a recording, or an error naming what it lacks. */
function asRecording(text: string): Recording {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not a input recording: it is not JSON.');
  }
  const missing = (what: string) => new Error(`This file is not a input recording: it has no ${what}.`);
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw missing('recording object');
  const rec = json as Partial<Record<keyof Recording, unknown>>;
  if (rec.version !== 1) throw missing('version 1 marker');
  if (!Array.isArray(rec.events)) throw missing('events list');
  for (const [i, e] of rec.events.entries()) {
    const fault = eventFault(e);
    if (fault !== null) throw new Error(`This file is not a input recording: its event ${i + 1} ${fault}.`);
  }
  if (rec.scene === undefined || !isSceneSnapshot(rec.scene)) throw missing('scene a replay can restore');
  if (rec.origin !== undefined && !isOrigin(rec.origin)) throw missing('canvas origin a replay can read');
  return { ...(json as Recording), viewport: viewportOf(rec.viewport) };
}

/** A recording's viewport. Files saved before 2026-11-17 name its size `w`/`h`. */
function viewportOf(raw: unknown): Recording['viewport'] {
  const v = (raw ?? {}) as { width?: unknown; height?: unknown; w?: unknown; h?: unknown };
  const n = (a: unknown, b: unknown) => (typeof a === 'number' ? a : typeof b === 'number' ? b : 0);
  return { width: n(v.width, v.w), height: n(v.height, v.h) };
}

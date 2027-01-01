/** Recording persistence helpers.
 *
 *  `serializeRecording` produces a gzipped Blob suitable for download;
 *  `deserializeRecording` parses either a gzipped or plain-JSON file back
 *  into a `Recording`.
 *
 *  Magic-byte sniffing on load keeps pre-gzip recordings playable.
 */

import { getOwn } from '@weasel-js/registry';
import {
  CLIPBOARD_TYPES, KEY_TYPES, MOUSE_TYPES, PINCH_TYPES, POINTER_TYPES,
  type RecordedClipboardItem, type RecordedDrop, type RecordedEvent, type RecordedPaste, type Recording, type RecordingBaseline,
} from './recording';

const EVENT_TYPES: ReadonlySet<unknown> = new Set<RecordedEvent['type']>([
  ...POINTER_TYPES, ...MOUSE_TYPES, ...KEY_TYPES, ...CLIPBOARD_TYPES, ...PINCH_TYPES, 'text',
]);

const TARGETS: ReadonlySet<unknown> = new Set<RecordedEvent['target']>(['canvas', 'document', 'other']);
type FieldCheck = (value: unknown) => string | null;
const required = (valid: (value: unknown) => boolean, fault: string): FieldCheck =>
  (value) => valid(value) ? null : fault;
const optional = (check: FieldCheck): FieldCheck => (value) => value === undefined ? null : check(value);
const text = (value: unknown) => typeof value === 'string';
const number = (name: string) => optional(required(Number.isFinite, `has a ${name} that is not a number`));
const string = (name: string) => optional(required(text, `has a ${name} that is not text`));
const flag = (name: string) => optional(required((value) => typeof value === 'boolean', `has a ${name} that is not true or false`));

/** Whether `o` is a canvas origin: a finite `left` and `top`. */
function isOrigin(o: unknown): boolean {
  return isObject(o) && Number.isFinite((o as { left?: unknown }).left) && Number.isFinite((o as { top?: unknown }).top);
}

const EVENT_FIELDS = {
  type: required((value) => EVENT_TYPES.has(value), 'is not a supported input event'),
  t: required(Number.isFinite, 'has no time'),
  target: required((value) => TARGETS.has(value), 'has no target'),
  origin: optional(required(isOrigin, 'has an invalid canvas origin')),
  clientX: number('clientX'), clientY: number('clientY'), key: string('key'),
  button: number('button'), buttons: number('buttons'),
  scale: number('scale'), rotation: number('rotation'),
  deltaX: number('deltaX'), deltaY: number('deltaY'), deltaMode: number('deltaMode'),
  m: number('m'), pointerId: number('pointerId'), pressure: number('pressure'),
  tiltX: number('tiltX'), tiltY: number('tiltY'), twist: number('twist'),
  code: string('code'), pointerType: string('pointerType'),
  repeat: flag('repeat'), inField: flag('inField'), isPrimary: flag('isPrimary'),
  altKey: flag('altKey'), ctrlKey: flag('ctrlKey'), metaKey: flag('metaKey'), shiftKey: flag('shiftKey'),
} satisfies Record<keyof RecordedEvent, FieldCheck>;

/** What keeps `e` from being an event replay can dispatch as recorded, or null for nothing. */
function eventFault(e: unknown): string | null {
  if (!isObject(e)) return 'is not an object';
  const ev = e as Partial<Record<keyof RecordedEvent, unknown>>;
  const headerFault = EVENT_FIELDS.type(ev.type) ?? EVENT_FIELDS.t(ev.t) ?? EVENT_FIELDS.target(ev.target);
  if (headerFault) return headerFault;
  if (ev.type === 'paste' || ev.type === 'drop') {
    const fault = pasteFault((e as { items?: unknown }).items);
    if (fault) return fault;
    if (ev.type === 'drop' && !(Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY))) return 'has no position';
  } else if (ev.type === 'text') {
    const fault = textFault(e as { node?: unknown; content?: unknown; end?: unknown });
    if (fault) return fault;
  } else if (ev.type === 'keydown' || ev.type === 'keyup') {
    if (!text(ev.key)) return 'has no key';
  } else if (!(Number.isFinite(ev.clientX) && Number.isFinite(ev.clientY))) return 'has no position';
  if (ev.type === 'gesturestart' || ev.type === 'gesturechange' || ev.type === 'gestureend') {
    if (!(Number.isFinite(ev.scale) && Number.isFinite(ev.rotation))) return 'has no pinch scale or rotation';
  }
  for (const [field, check] of Object.entries(EVENT_FIELDS)) {
    const fault = check(getOwn(ev, field as keyof RecordedEvent));
    if (fault) return fault;
  }
  return null;
}

const isObject = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);

/** What keeps `items` from being a paste's clipboard as a file holds it, or null for nothing: each a string flavor
 *  with its `type` and `data`, or a file with its `type`, `name`, and bytes as base64 `data`. */
function pasteFault(items: unknown): string | null {
  if (!Array.isArray(items)) return 'has no clipboard items';
  for (const item of items) {
    if (!isObject(item)) return 'has a clipboard item that is not an object';
    const { kind, type, data, name, lastModified } = item as { kind?: unknown; type?: unknown; data?: unknown; name?: unknown; lastModified?: unknown };
    if (!text(type) || !text(data)) return 'has a clipboard item with no type or data';
    if (kind === 'file' && lastModified !== undefined && !Number.isFinite(lastModified)) return 'has a file with an invalid modification date';
    if (kind === 'file' ? !text(name) || !isBase64(data as string) : kind !== 'string') return 'has a clipboard item that is neither text nor a file';
  }
  return null;
}

/** What keeps `e` from being text a replay can write, or null for nothing: the id of the node it was typed in, with
 *  either what the edit held or how it ended. The styling of its runs is the editor's, which reads it as a document's. */
function textFault({ node, content, end }: { node?: unknown; content?: unknown; end?: unknown }): string | null {
  if (!text(node)) return 'has no text node';
  if (content === undefined) return end === 'commit' || end === 'cancel' ? null : 'has no text content or end';
  if (end !== undefined) return 'has both text content and an end';
  if (!isObject(content)) return 'has text content that is not an object';
  const { runs, selection, style, holder } = content as { runs?: unknown; selection?: unknown; style?: unknown; holder?: unknown };
  if (!Array.isArray(runs) || !runs.every((r) => isObject(r) && text((r as { text?: unknown }).text))) return 'has text runs without text';
  if (!isTextRange(selection)) return 'has an invalid text selection';
  if (style !== undefined && !isObject(style)) return 'has a text style that is not an object';
  return holder === undefined || typeof holder === 'boolean' ? null : 'has a holder that is not true or false';
}

function isTextRange(v: unknown): boolean {
  if (!isObject(v)) return false;
  const { start, end, backward } = v as { start?: unknown; end?: unknown; backward?: unknown };
  return Number.isInteger(start) && Number.isInteger(end) && (start as number) >= 0 && (end as number) >= (start as number)
    && (backward === undefined || typeof backward === 'boolean');
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

function isBase64(data: string): boolean {
  return (data.endsWith('=') ? data.length % 4 === 0 : data.length % 4 !== 1) && BASE64.test(data);
}

/** `bytes` as base64. */
function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function transfers(e: RecordedEvent): e is RecordedPaste | RecordedDrop {
  return e.type === 'paste' || e.type === 'drop';
}

/** `rec` as JSON keeps it: each pasted file's bytes read into its item as base64 `data`. */
async function withFilesEncoded(rec: Recording): Promise<unknown> {
  if (!rec.events.some(transfers)) return rec;
  const events = await Promise.all(rec.events.map(async (e) => {
    if (!transfers(e)) return e;
    const items = await Promise.all(e.items.map(async (item: RecordedClipboardItem) => (item.kind === 'string' ? item : {
      kind: 'file', type: item.type, name: item.name, data: toBase64(await blobToBytes(item.file)),
      ...(item.file instanceof File ? { lastModified: item.file.lastModified } : {}),
    })));
    return { ...e, items };
  }));
  return { ...rec, events };
}

/** `rec`, read from JSON, with each pasted file's base64 `data` made a `File` again. */
function withFilesDecoded(rec: Recording): Recording {
  if (!rec.events.some(transfers)) return rec;
  const events = rec.events.map((e) => {
    if (!transfers(e)) return e;
    const items = e.items.map((item) => {
      if (item.kind === 'string') return item;
      const { data, name, type, lastModified } = item as unknown as { data: string; name: string; type: string; lastModified?: number };
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      return { kind: 'file' as const, type, name, file: new File([bytes], name, { type, lastModified }) };
    });
    return { ...e, items };
  });
  return { ...rec, events };
}

const isIds = (v: unknown): boolean => Array.isArray(v) && v.every((id) => typeof id === 'string');
const isOptionsByOwner = (v: unknown): boolean => isObject(v) && Object.values(v as object).every(isObject);
const optionalText = (v: unknown): boolean => v === undefined || typeof v === 'string';

/** Whether `m` is a mode a baseline may name: absent, or an id and, if it names one, a target's id. */
const isRecordedMode = (m: unknown): boolean => {
  if (m === undefined) return true;
  if (!isObject(m)) return false;
  const { id, target } = m as { id?: unknown; target?: unknown };
  return typeof id === 'string' && optionalText(target);
};

const idOrNone = (v: unknown): boolean => v === null || optionalText(v);
const isIndices = (v: unknown): boolean => Array.isArray(v) && v.every((i) => Number.isInteger(i) && i >= 0);
const isSpan = (v: unknown): boolean => v === undefined
  || (isObject(v) && Number.isFinite((v as { min?: unknown }).min) && Number.isFinite((v as { max?: unknown }).max));
const isGuides = (v: unknown): boolean => Array.isArray(v) && v.every((g) => {
  if (!isObject(g)) return false;
  const { id, axis, offset, span } = g as { id?: unknown; axis?: unknown; offset?: unknown; span?: unknown };
  return typeof id === 'string' && (axis === 'x' || axis === 'y') && Number.isFinite(offset) && isSpan(span);
});

const isTransform = (v: unknown): boolean => isObject(v) && typeof (v as { kind?: unknown }).kind === 'string';
const isPlacement = (v: unknown): boolean => {
  if (!isObject(v)) return false;
  const { transform, poses } = v as { transform?: unknown; poses?: unknown };
  return isTransform(transform) && (poses === null
    || (Array.isArray(poses) && poses.every((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string')));
};
/** Whether `v` is what Transform Again remembered: `null` for nothing, or a transform with a kind, the ids it left
 *  selected, and for a duplicate its placements. The transforms are the host's, and its restore reads them. */
const isTransformMemory = (v: unknown): boolean => {
  if (v === null) return true;
  if (!isObject(v)) return false;
  const { transform, subject, placements } = v as { transform?: unknown; subject?: unknown; placements?: unknown };
  return isTransform(transform) && isIds(subject)
    && (placements === undefined || (Array.isArray(placements) && placements.every(isPlacement)));
};

/** Whether `s` is a baseline replay can restore: none, or a version 2 snapshot holding a scene and a view, with,
 *  where it names them, a tool's id or `null` (and the same for the tool its mode returns to, its entered group and
 *  its symmetry group), a list of selected ids, an object of option values per owner, a mode, a list of anchor
 *  indices, an object of preference values, a list of guides, an undo stack, and what Transform Again
 *  remembered. The scene, the view,
 *  each preference's value and the undo stack are the host's, of any JSON shape, and its restore checks them. */
const isSceneSnapshot = (s: unknown): boolean => {
  if (s === null) return true;
  if (!isObject(s)) return false;
  const b = s as Partial<Record<keyof RecordingBaseline, unknown>>;
  return b.version === 2 && 'scene' in b && 'view' in b
    && idOrNone(b.tool) && idOrNone(b.returnTool) && idOrNone(b.enteredGroup) && idOrNone(b.symmetry)
    && (b.selection === undefined || isIds(b.selection))
    && (b.toolOptions === undefined || isOptionsByOwner(b.toolOptions))
    && isRecordedMode(b.mode)
    && (b.anchors === undefined || isIndices(b.anchors))
    && (b.prefs === undefined || isObject(b.prefs))
    && (b.guides === undefined || isGuides(b.guides))
    && (b.transformAgain === undefined || isTransformMemory(b.transformAgain));
};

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
    // lib.dom's types (since TS 5.7) parameterize Uint8Array on its underlying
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
  const json = JSON.stringify(await withFilesEncoded(rec));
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
const RECORDING_FIELDS = {
  version: required((value) => value === 1, 'version 1 marker'),
  events: required(Array.isArray, 'events list'),
  scene: required(isSceneSnapshot, 'scene a replay can restore'),
  startedAt: required(text, 'start timestamp'),
  profile: optional(required((value) => value === 'full' || value === 'gesture-only' || value === 'events-only', 'known profile')),
  origin: optional(required(isOrigin, 'canvas origin a replay can read')),
  duration: optional(required(Number.isFinite, 'finite duration')),
  viewport: () => null,
} satisfies Record<keyof Recording, FieldCheck>;

function asRecording(text: string): Recording {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not an input recording: it is not JSON.');
  }
  const missing = (what: string) => new Error(`This file is not an input recording: it has no ${what}.`);
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw missing('recording object');
  const rec = json as Partial<Record<keyof Recording, unknown>>;
  const versionFault = RECORDING_FIELDS.version(rec.version);
  if (versionFault) throw missing(versionFault);
  const eventsFault = RECORDING_FIELDS.events(rec.events);
  if (eventsFault || !Array.isArray(rec.events)) throw missing(eventsFault ?? 'events list');
  for (const [i, e] of rec.events.entries()) {
    const fault = eventFault(e);
    if (fault !== null) throw new Error(`This file is not an input recording: its event ${i + 1} ${fault}.`);
  }
  for (const [field, check] of Object.entries(RECORDING_FIELDS)) {
    const fault = check(getOwn(rec, field as keyof Recording));
    if (fault) throw missing(fault);
  }
  return withFilesDecoded({ ...(json as Recording), viewport: viewportOf(rec.viewport) });
}

/** A recording's viewport. Files saved before 2026-11-17 name its size `w`/`h`. */
function viewportOf(raw: unknown): Recording['viewport'] {
  const v = (raw ?? {}) as { width?: unknown; height?: unknown; w?: unknown; h?: unknown };
  const n = (a: unknown, b: unknown) => (typeof a === 'number' ? a : typeof b === 'number' ? b : 0);
  return { width: n(v.width, v.w), height: n(v.height, v.h) };
}

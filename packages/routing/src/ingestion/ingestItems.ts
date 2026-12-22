/**
 * IngestItem materialization — turns a live `DataTransfer` (drop) or
 * clipboard `DataTransfer` (paste) into fully-owned `IngestItem[]`.
 *
 * `DataTransfer` items are only readable while the originating DOM event is
 * on the stack, so BOTH functions must be called synchronously from the event
 * handler. `itemsFromDataTransfer` kicks off every `getAsString` read
 * immediately and resolves once all strings are collected;
 * `itemsFromClipboardData` is fully synchronous (`getData` + `files`).
 *
 * MIME strings are normalized to bare lowercase `type/subtype` (parameters
 * like `;charset=utf-8` stripped) — downstream exact matching (binding
 * `types`, content-handler `match`) assumes the bare form.
 *
 * Output shape: **files first (source order), then strings (item order)**.
 * For paste (`itemsFromClipboardData`) string flavors are emitted in
 * `INGEST_STRING_MIMES` order: text/plain, text/html, text/uri-list, then
 * the admitted ones in the order they were first admitted.
 */
import { mimeEssence, UNKNOWN_MIME, type IngestItem } from '@weasel-js/gestures';
import { createHolds } from '@weasel-js/registry';

export type { IngestItem };

/** The string flavors the kit always keeps. Any other is dropped at
 *  materialization unless {@link admitIngestMime} has admitted it. */
export const INGEST_STRING_MIMES: ReadonlySet<string> = new Set([
  'text/plain',
  'text/html',
  'text/uri-list',
]);

const FALLBACK_MIME = 'application/octet-stream';

/** Normalize a raw MIME to bare lowercase `type/subtype`. */
function normalizeMime(raw: string): string {
  return mimeEssence(raw) || FALLBACK_MIME;
}

const admitted = createHolds<string>();

/**
 * Keep string flavors of `mime` on drops, drags and pastes as well as the
 * {@link INGEST_STRING_MIMES}, so content from the app's own UI can travel
 * under a type of its own. Returns a release; the flavor is kept while any
 * admission of it is unreleased. Core admits each exact MIME a registered
 * content handler names.
 */
export function admitIngestMime(mime: string): () => void {
  return admitted.hold(normalizeMime(mime));
}

const keepsString = (mime: string): boolean => INGEST_STRING_MIMES.has(mime) || admitted.has(mime);

/** Wrap raw `File`s (file picker, `CanvasExtensionApi.ingest`) as
 *  `IngestItem`s, normalizing each MIME the same way the drop/paste paths
 *  do. Synchronous — `File` objects are already fully owned. */
export function itemsFromFiles(files: File[]): IngestItem[] {
  return files.map((file) => ({ kind: 'file', mime: normalizeMime(file.type), file }));
}

/** Capture the readable files and string flavors while the drop event is live. */
export function captureDrop(dt: DataTransfer): { items: readonly IngestItem[]; read: () => Promise<IngestItem[]> } {
  const files: File[] = [];
  const strings: { mime: string; item: DataTransferItem }[] = [];
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === 'file') {
      const file = item.getAsFile();
      if (file) files.push(file);
    } else if (item.kind === 'string') {
      const mime = normalizeMime(item.type);
      if (keepsString(mime)) strings.push({ mime, item });
    }
  }

  const ready = itemsFromFiles(files.length > 0 ? files : Array.from(dt.files ?? []));
  const pending = strings.map(({ mime }): PendingIngestItem => ({ pending: 'string', mime }));
  return {
    items: [...ready, ...pending as unknown as IngestItem[]],
    read: () => {
      const reads = strings.map(({ mime, item }) => new Promise<IngestItem>((resolve) => {
        item.getAsString((text) => { resolve({ kind: 'string', mime, text }); });
      }));
      return Promise.all(reads).then((read) => [...ready, ...read]);
    },
  };
}

/** Materialize a drop's `DataTransfer`. MUST be called during the `drop` event dispatch. */
export function itemsFromDataTransfer(dt: DataTransfer): Promise<IngestItem[]> {
  return captureDrop(dt).read();
}

/** What a drag still in flight says of one item: whether it is a file or a
 *  string, and its MIME. No `file` or `text` until the drop. */
export interface PendingIngestItem {
  readonly pending: 'file' | 'string';
  readonly mime: string;
}

/** A file's MIME as the browser names it, or `''` for one it does not name yet. */
function namedMime(type: string | undefined): string {
  const mime = type ? normalizeMime(type) : '';
  return mime === 'application/x-moz-file' ? '' : mime;
}

/**
 * What a drag still in flight says it carries: one item per flavor, kind and
 * MIME only. A browser withholds contents until the drop, so nothing may read
 * `file` or `text` off these; they exist to ask which bindings would match and
 * to preview what the drop would make. Each is typed `IngestItem` so a drop
 * spec can be asked about it; {@link pendingKindOf} tells them apart.
 * A file the browser does not name yet (Firefox reports
 * `application/x-moz-file`, others only a `Files` type) is `UNKNOWN_MIME`
 * while the drag is protected, and its file's own type once the drop makes it readable.
 */
export function itemTypesFromDataTransfer(dt: DataTransfer): readonly IngestItem[] {
  const pending: PendingIngestItem[] = [];
  for (const item of Array.from(dt.items ?? [])) {
    if (item.kind === 'file') {
      // At the drop the file is readable, and its own type is what the dispatch after it sees.
      const mime = namedMime(item.type) || namedMime(item.getAsFile()?.type);
      pending.push({ pending: 'file', mime: mime || UNKNOWN_MIME });
    } else if (item.kind === 'string') {
      const mime = normalizeMime(item.type);
      if (keepsString(mime)) pending.push({ pending: 'string', mime });
    }
  }
  // As in `itemsFromDataTransfer`: a source listing files only in `files`.
  const hasFile = () => pending.some((p) => p.pending === 'file');
  if (!hasFile()) {
    for (const file of Array.from(dt.files ?? [])) pending.push({ pending: 'file', mime: file.type ? normalizeMime(file.type) : UNKNOWN_MIME });
  }
  if (!hasFile() && Array.from(dt.types ?? []).includes('Files')) pending.push({ pending: 'file', mime: UNKNOWN_MIME });
  return pending as unknown as IngestItem[];
}

/** Whether an item from {@link itemTypesFromDataTransfer} is a file or a
 *  string; undefined for a materialized item, which has its `kind`. */
export function pendingKindOf(item: IngestItem): PendingIngestItem['pending'] | undefined {
  return (item as unknown as Partial<PendingIngestItem>).pending;
}

/** Each string flavor `cd` offers, by its normalized MIME, as the type it offers it under; the first offered wins.
 *  Undefined for a clipboard that lists no types. */
function offeredStrings(cd: DataTransfer): Map<string, string> | undefined {
  if (!cd.types) return undefined;
  const offered = new Map<string, string>();
  for (const type of Array.from(cd.types)) {
    if (type === 'Files') continue;
    const mime = normalizeMime(type);
    if (!offered.has(mime)) offered.set(mime, type);
  }
  return offered;
}

/** Materialize a paste's `clipboardData`. Fully synchronous. A flavor the
 *  clipboard lists is kept even when its text is empty. */
export function itemsFromClipboardData(cd: DataTransfer): IngestItem[] {
  const out: IngestItem[] = [];
  for (const file of Array.from(cd.files ?? [])) {
    out.push({ kind: 'file', mime: normalizeMime(file.type), file });
  }
  const offered = offeredStrings(cd);
  for (const mime of new Set([...INGEST_STRING_MIMES, ...admitted.keys()])) {
    const type = offered ? offered.get(mime) : mime;
    if (type === undefined) continue;
    const text = cd.getData(type);
    if (offered || text) out.push({ kind: 'string', mime, text });
  }
  return out;
}

/**
 * One piece of external content arriving via OS drop, clipboard paste, or a
 * file picker — fully materialized (string contents already read), so it is
 * safe to hold past the originating DOM event. `File` is a lib.dom type;
 * no runtime DOM dependency.
 */
export type IngestItem =
  | { kind: 'file'; mime: string; file: File }
  | { kind: 'string'; mime: string; text: string };

/**
 * What a drag still in flight says of one piece of content: whether it is a
 * file or a string, and its MIME. A browser withholds the rest until the drop,
 * so it has no `kind`, `file`, or `text`.
 */
export interface PendingIngestItem {
  readonly kind?: undefined;
  readonly pending: 'file' | 'string';
  readonly mime: string;
}

/** What a drag or a drop carries: content already read, which has a `kind`, or not yet, which has `pending`. */
export type CarriedItem = IngestItem | PendingIngestItem;

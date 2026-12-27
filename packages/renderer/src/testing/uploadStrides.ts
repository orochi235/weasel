import type { RecordedLayout, RecordedStride } from './recordedLayout';

/** What is known of the stride of one upload, or of several alike. */
export interface StrideRecord {
  stride: RecordedStride | undefined;
  /** The layout the stride came from, and the buffer it read there: a copy puts an upload in a second buffer. */
  layout: RecordedLayout | undefined;
  buffer: object | undefined;
  /** The one stride that layout has given, kept while the layout is ambiguous. */
  known: number | undefined;
  /** The equal record that stands for this one from here on. */
  mergedInto: StrideRecord | null;
}

export const strideRecord = (
  stride: RecordedStride | undefined, layout: RecordedLayout | undefined, buffer: object | undefined,
): StrideRecord => ({ stride, layout, buffer, known: stride ?? undefined, mergedInto: null });

/** The record that stands for `record` now. */
function standIn(record: StrideRecord): StrideRecord {
  let at = record;
  while (at.mergedInto) at = at.mergedInto;
  return at;
}

/** The stride `record` has now. */
export const currentStride = (record: StrideRecord): RecordedStride | undefined => standIn(record).stride;

/** `record` on its own again, as its stand-in has it, so a change to it reaches no other. */
export function own(record: StrideRecord): StrideRecord {
  if (record.mergedInto) {
    const { stride, layout, buffer, known } = standIn(record);
    Object.assign(record, { stride, layout, buffer, known, mergedInto: null });
  }
  return record;
}

/** Whether `a` and `b` settle alike from here on. */
export const sameStride = (a: StrideRecord, b: StrideRecord): boolean => (
  a.layout === b.layout && a.buffer === b.buffer && a.known === b.known && a.stride === b.stride
);

/** `layout` now reads `buffer`, which holds the record's upload, at `stride`. A stride already known gives way only
 *  to an ambiguous one: the setup may be the next upload's, and the draw settles it. */
export function restride(
  record: StrideRecord, buffer: object, layout: RecordedLayout | undefined, stride: RecordedStride,
): void {
  if (record.stride === undefined) Object.assign(record, { buffer, layout });
  else if (record.layout !== layout || record.buffer !== buffer) return;
  if (stride === null) record.stride = null;
  else if (record.known === undefined || record.known === stride) record.stride = record.known = stride;
}

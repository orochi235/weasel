import type { RecordedLayout, RecordedStride } from './recordedLayout';

/** What is known of the stride of one upload, or of several alike. */
export interface StrideRecord {
  stride: RecordedStride | undefined;
  /** The layout the stride came from. */
  layout: RecordedLayout | undefined;
  /** The one stride that layout has given, kept while the layout is ambiguous. */
  known: number | undefined;
  /** The equal record that stands for this one from here on. */
  mergedInto: StrideRecord | null;
}

export const strideRecord = (stride: RecordedStride | undefined, layout: RecordedLayout | undefined): StrideRecord => (
  { stride, layout, known: stride ?? undefined, mergedInto: null }
);

/** The stride `record` has now. */
export function currentStride(record: StrideRecord): RecordedStride | undefined {
  let at = record;
  while (at.mergedInto) at = at.mergedInto;
  return at.stride;
}

/** `layout` now reads the record's buffer at `stride`. A stride already known gives way only to an ambiguous one: the
 *  setup may be the next upload's, and the draw settles it. */
export function restride(record: StrideRecord, layout: RecordedLayout, stride: RecordedStride): void {
  if (record.stride === undefined) record.layout = layout;
  else if (record.layout !== layout) return;
  if (stride === null) record.stride = null;
  else if (record.known === undefined || record.known === stride) record.stride = record.known = stride;
}

/** `records` with each that equals an earlier one merged into it: equal records settle alike from then on. */
function distinct(records: readonly StrideRecord[]): StrideRecord[] {
  const kept: StrideRecord[] = [];
  for (const record of records) {
    const same = kept.find((k) => k.layout === record.layout && k.known === record.known && k.stride === record.stride);
    if (same) record.mergedInto = same;
    else kept.push(record);
  }
  return kept;
}

/** The strides of uploads no draw can read, their bytes gone, that a later pointer or enable on their buffer may
 *  still settle. A buffer holds one record for each distinct state, however many uploads share it. */
export function unsettledStrides() {
  let unsettled = new WeakMap<object, StrideRecord[]>();
  const keep = (buffer: object, records: readonly StrideRecord[]) => {
    if (records.length > 0) unsettled.set(buffer, distinct(records));
    else unsettled.delete(buffer);
  };

  return {
    clear() { unsettled = new WeakMap(); },
    add(buffer: object, records: readonly StrideRecord[]) {
      if (records.length > 0) keep(buffer, [...unsettled.get(buffer) ?? [], ...records]);
    },
    /** `buffer` is written again: a stride settled by now is final. */
    written(buffer: object) {
      const records = unsettled.get(buffer);
      if (records) keep(buffer, records.filter((record) => typeof record.stride !== 'number'));
    },
    restride(buffer: object, layout: RecordedLayout, stride: RecordedStride) {
      const records = unsettled.get(buffer);
      if (!records) return;
      for (const record of records) restride(record, layout, stride);
      keep(buffer, records);
    },
  };
}

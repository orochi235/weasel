import { decodeModifiers, type RecordedClipboardItem, type RecordedDrop } from './recording';

/** The clipboard a replayed paste carries: a `DataTransfer` holding `items`, or where there is none (jsdom), a
 *  stand-in that answers the same reads. */
function clipboardOf(items: readonly RecordedClipboardItem[]): DataTransfer {
  const strings = items.filter((i) => i.kind === 'string');
  const files = items.flatMap((i) => (i.kind === 'file' ? [fileOf(i)] : []));
  if (typeof DataTransfer === 'function') {
    const dt = new DataTransfer();
    for (const { type, data } of strings) dt.setData(type, data);
    for (const file of files) dt.items.add(file);
    return dt;
  }
  const types = [...strings.map((s) => s.type), ...(files.length ? ['Files'] : [])];
  return {
    types, files, getData: (type: string) => strings.find((s) => s.type === type)?.data ?? '',
  } as unknown as DataTransfer;
}

/** A recorded file as a `File`, which a recording loaded from disk already holds. */
function fileOf(item: Extract<RecordedClipboardItem, { kind: 'file' }>): File {
  return item.file instanceof File ? item.file : new File([item.file], item.name, { type: item.type });
}

/** A paste carrying `items`, bubbling and cancelable as a live one is. */
export function buildPasteEvent(items: readonly RecordedClipboardItem[]): Event {
  const clipboardData = clipboardOf(items);
  // Where there is no DataTransfer (jsdom), the event cannot be handed the stand-in in its init.
  if (typeof ClipboardEvent === 'function' && typeof DataTransfer === 'function') {
    const e = new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true, clipboardData });
    // A browser that ignores the init's clipboard still reads the one given.
    if (e.clipboardData === clipboardData || e.clipboardData?.types.length) return e;
    Object.defineProperty(e, 'clipboardData', { value: clipboardData, configurable: true });
    return e;
  }
  const e = new Event('paste', { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(e, 'clipboardData', { value: clipboardData, configurable: true });
  return e;
}

export function buildDropEvent(rec: RecordedDrop, client: { clientX: number; clientY: number }): Event {
  const dataTransfer = clipboardOf(rec.items);
  const init = { bubbles: true, cancelable: true, composed: true, ...client, ...decodeModifiers(rec) };
  if (typeof DragEvent === 'function' && typeof DataTransfer === 'function') {
    return new DragEvent('drop', { ...init, dataTransfer });
  }
  const event = new MouseEvent('drop', init);
  Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
  return event;
}

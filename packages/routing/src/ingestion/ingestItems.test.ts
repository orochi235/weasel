import { describe, expect, it } from 'vitest';
import { UNKNOWN_MIME } from '@weasel-js/gestures';
import { admitIngestMime, itemsFromClipboardData, itemsFromDataTransfer, itemTypesFromDataTransfer } from './ingestItems';

const untyped = { kind: 'string' as const, type: '', getAsFile: () => null, getAsString: (cb: (s: string) => void) => cb('x') };
const dt = { items: [untyped], files: [] } as unknown as DataTransfer;

describe('an untyped string item', () => {
  it('is offered during the drag exactly when the drop takes it', async () => {
    const release = admitIngestMime('application/octet-stream');
    try {
      const dropped = await itemsFromDataTransfer(dt);
      expect(dropped.map((i) => i.mime)).toEqual(['application/octet-stream']);
      expect(itemTypesFromDataTransfer(dt)).toEqual([{ pending: 'string', mime: 'application/octet-stream' }]);
    } finally { release(); }
    expect(await itemsFromDataTransfer(dt)).toEqual([]);
    expect(itemTypesFromDataTransfer(dt)).toEqual([]);
  });
});

describe('a source with files but no items', () => {
  it('offers the files\' types, as the drop materializes them', async () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const filesOnly = { items: [], files: [file] } as unknown as DataTransfer;
    expect((await itemsFromDataTransfer(filesOnly)).map((i) => i.mime)).toEqual(['image/png']);
    expect(itemTypesFromDataTransfer(filesOnly)).toEqual([{ pending: 'file', mime: 'image/png' }]);
  });
});

describe('a source with string items and files only in its file list', () => {
  it('materializes and offers the files beside the strings', async () => {
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const plain = { ...untyped, type: 'text/plain' };
    const mixed = { items: [plain], files: [file], types: ['text/plain', 'Files'] } as unknown as DataTransfer;
    expect((await itemsFromDataTransfer(mixed)).map((i) => i.mime)).toEqual(['image/png', 'text/plain']);
    expect(itemTypesFromDataTransfer(mixed)).toEqual([{ pending: 'string', mime: 'text/plain' }, { pending: 'file', mime: 'image/png' }]);
    const named = { items: [plain], files: [], types: ['text/plain', 'Files'] } as unknown as DataTransfer;
    expect(itemTypesFromDataTransfer(named)).toEqual([{ pending: 'string', mime: 'text/plain' }, { pending: 'file', mime: UNKNOWN_MIME }]);
  });
});

describe('a file item with a blank type', () => {
  const item = (file: File | null) => ({ kind: 'file' as const, type: '', getAsFile: () => file, getAsString: () => {} });

  it('is a file of unknown type while the drag withholds it', () => {
    const dragging = { items: [item(null)], files: [] } as unknown as DataTransfer;
    expect(itemTypesFromDataTransfer(dragging)).toEqual([{ pending: 'file', mime: UNKNOWN_MIME }]);
  });

  it("is its file's own type once the drop makes the file readable", () => {
    const pdf = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    const dropped = { items: [item(pdf)], files: [pdf] } as unknown as DataTransfer;
    expect(itemTypesFromDataTransfer(dropped)).toEqual([{ pending: 'file', mime: 'application/pdf' }]);
  });

  it.each(['its item', 'the file list'])('has the MIME the drop gives it when %s reads as a file with no type', async (from) => {
    const notes = new File(['x'], 'notes.txt');
    const items = from === 'its item' ? [item(notes)] : [];
    const dropped = { items, files: [notes] } as unknown as DataTransfer;
    const [taken] = await itemsFromDataTransfer(dropped);
    expect(taken!.mime).toBe('application/octet-stream');
    expect(itemTypesFromDataTransfer(dropped)).toEqual([{ pending: 'file', mime: taken!.mime }]);
  });
});

describe('a paste', () => {
  const clipboard = (data: Record<string, string>) => ({
    files: [], types: Object.keys(data), getData: (t: string) => new Map(Object.entries(data)).get(t) ?? '',
  }) as unknown as DataTransfer;

  it('reads an admitted flavor offered with parameters, under its bare name', () => {
    const release = admitIngestMime('application/x-widget');
    try {
      expect(itemsFromClipboardData(clipboard({ 'application/x-widget;version=1': 'w' })))
        .toEqual([{ kind: 'string', mime: 'application/x-widget', text: 'w' }]);
    } finally { release(); }
  });

  it('keeps a flavor that is offered with empty text', () => {
    const release = admitIngestMime('application/x-marker');
    try {
      expect(itemsFromClipboardData(clipboard({ 'application/x-marker': '' })))
        .toEqual([{ kind: 'string', mime: 'application/x-marker', text: '' }]);
    } finally { release(); }
  });
});

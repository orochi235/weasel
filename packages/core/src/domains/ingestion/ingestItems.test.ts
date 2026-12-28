import { describe, it, expect } from 'vitest';
import {
  admitIngestMime, itemsFromDataTransfer, itemsFromClipboardData, itemsFromFiles, itemTypesFromDataTransfer,
} from '@weasel-js/routing';

/** Minimal DataTransferItem stand-in (jsdom has no DataTransfer constructor). */
function fileItem(name: string, type: string) {
  const file = new File(['x'], name, { type });
  return { kind: 'file' as const, type, getAsFile: () => file };
}
function stringItem(type: string, text: string) {
  return { kind: 'string' as const, type, text };
}
function dt(items: (ReturnType<typeof fileItem> | ReturnType<typeof stringItem>)[], files: File[] = []) {
  const text = new Map(items.flatMap((i) => i.kind === 'string' ? [[i.type, i.text] as const] : []));
  return { items, files, getData: (type: string) => text.get(type) ?? '' } as unknown as DataTransfer;
}

describe('itemsFromDataTransfer', () => {
  it('materializes files and strings', async () => {
    const out = await itemsFromDataTransfer(dt([
      fileItem('a.png', 'image/png'),
      stringItem('text/plain', 'hello'),
    ]));
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ kind: 'file', mime: 'image/png' });
    expect(out[1]).toMatchObject({ kind: 'string', mime: 'text/plain', text: 'hello' });
  });

  it('ignores string flavors outside the supported set', async () => {
    const out = await itemsFromDataTransfer(dt([stringItem('application/x-moz-custom', 'x')]));
    expect(out).toHaveLength(0);
  });

  it('falls back to dataTransfer.files when items is empty', async () => {
    const f = new File(['x'], 'b.jpg', { type: 'image/jpeg' });
    const out = await itemsFromDataTransfer(dt([], [f]));
    expect(out).toEqual([{ kind: 'file', mime: 'image/jpeg', file: f }]);
  });

  it('defaults a missing file MIME to application/octet-stream', async () => {
    const f = new File(['x'], 'noext', { type: '' });
    const out = await itemsFromDataTransfer(dt([], [f]));
    expect(out[0]).toMatchObject({ mime: 'application/octet-stream' });
  });

  it('reads strings synchronously while the transfer is live', async () => {
    const transfer = dt([stringItem('text/plain', 'sync-test')]);
    const promise = itemsFromDataTransfer(transfer);
    transfer.getData = () => { throw new Error('transfer is no longer readable'); };
    expect(await promise).toEqual([{ kind: 'string', mime: 'text/plain', text: 'sync-test' }]);
  });

  it('preserves string item order', async () => {
    const out = await itemsFromDataTransfer(dt([
      stringItem('text/html', '<b>first</b>'),
      stringItem('text/plain', 'second'),
    ]));
    expect(out).toEqual([
      { kind: 'string', mime: 'text/html', text: '<b>first</b>' },
      { kind: 'string', mime: 'text/plain', text: 'second' },
    ]);
  });

  it('normalizes MIME parameters and case (bare type/subtype)', async () => {
    const f = new File(['x'], 'a.png', { type: 'IMAGE/PNG' });
    const out = await itemsFromDataTransfer(dt([], [f]));
    expect(out[0]).toMatchObject({ mime: 'image/png' });
    // Parameter stripping: a string item advertising a charset still filters
    // into the supported set and stores the bare mime.
    const withParams = await itemsFromDataTransfer(
      dt([stringItem('text/plain;charset=utf-8', 'hi')]),
    );
    expect(withParams).toEqual([{ kind: 'string', mime: 'text/plain', text: 'hi' }]);
  });
});

describe('itemsFromFiles', () => {
  it('wraps files with normalized MIMEs (case, params, empty→octet-stream)', () => {
    const png = new File(['x'], 'a.png', { type: 'IMAGE/PNG' });
    const csv = new File(['x'], 'b.csv', { type: 'text/csv;charset=utf-8' });
    const bare = new File(['x'], 'noext', { type: '' });
    expect(itemsFromFiles([png, csv, bare])).toEqual([
      { kind: 'file', mime: 'image/png', file: png },
      { kind: 'file', mime: 'text/csv', file: csv },
      { kind: 'file', mime: 'application/octet-stream', file: bare },
    ]);
  });
});

describe('itemsFromClipboardData', () => {
  it('reads files and text flavors synchronously', () => {
    const f = new File(['x'], 'c.png', { type: 'image/png' });
    const cd = {
      files: [f],
      getData: (t: string) => (t === 'text/plain' ? 'pasted' : ''),
    } as unknown as DataTransfer;
    const out = itemsFromClipboardData(cd);
    expect(out).toEqual([
      { kind: 'file', mime: 'image/png', file: f },
      { kind: 'string', mime: 'text/plain', text: 'pasted' },
    ]);
  });
});

describe('admitIngestMime', () => {
  const CUSTOM = 'application/x-app-stencil';

  it('keeps an admitted string flavor on drop, drag and paste until released', async () => {
    const drop = () => dt([stringItem(CUSTOM, 'decision')]);
    const cd = { files: [], getData: (t: string) => (t === CUSTOM ? 'decision' : '') } as unknown as DataTransfer;
    const release = admitIngestMime('Application/X-App-Stencil; charset=utf-8');
    try {
      expect(await itemsFromDataTransfer(drop())).toEqual([{ kind: 'string', mime: CUSTOM, text: 'decision' }]);
      expect(itemTypesFromDataTransfer(drop())).toEqual([{ pending: 'string', mime: CUSTOM }]);
      expect(itemsFromClipboardData(cd)).toEqual([{ kind: 'string', mime: CUSTOM, text: 'decision' }]);
    } finally {
      release();
    }
    expect(await itemsFromDataTransfer(drop())).toEqual([]);
    expect(itemTypesFromDataTransfer(drop())).toEqual([]);
    expect(itemsFromClipboardData(cd)).toEqual([]);
  });

  it('counts admissions, so one release leaves another admitter\'s flavor in place', async () => {
    const a = admitIngestMime(CUSTOM);
    const b = admitIngestMime(CUSTOM);
    a();
    a();
    expect(await itemsFromDataTransfer(dt([stringItem(CUSTOM, 'x')]))).toHaveLength(1);
    b();
    expect(await itemsFromDataTransfer(dt([stringItem(CUSTOM, 'x')]))).toHaveLength(0);
  });

  it('pastes the default flavors before admitted ones', () => {
    const release = admitIngestMime(CUSTOM);
    const cd = { files: [], getData: (t: string) => (t === CUSTOM || t === 'text/plain' ? t : '') } as unknown as DataTransfer;
    expect(itemsFromClipboardData(cd).map((it) => it.mime)).toEqual(['text/plain', CUSTOM]);
    release();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { writeOsClipboard } from './osClipboard';
import { WEASEL_CLIPBOARD_MIME, WEASEL_CLIPBOARD_MIME_WEB } from './wireFormat';

describe('writeOsClipboard', () => {
  const unhandled: unknown[] = [];
  const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
  afterEach(() => {
    process.off('unhandledRejection', onUnhandled);
    unhandled.length = 0;
  });

  it('handles a promised flavor that rejects on a page with no clipboard API', async () => {
    expect((globalThis as { ClipboardItem?: unknown }).ClipboardItem).toBeUndefined();
    process.on('unhandledRejection', onUnhandled);
    await writeOsClipboard({ 'image/svg+xml': Promise.reject(new Error('warm failed')) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).toEqual([]);
  });
});

describe('writeOsClipboard over a clipboard', () => {
  type Item = { data: Record<string, Blob | Promise<Blob>> };
  /** What landed on the clipboard, oldest first. A write lands once all its flavors resolve, as Chromium's does. */
  let landed: Record<string, string>[];
  let write: ReturnType<typeof vi.fn<(items: Item[]) => Promise<void>>>;

  beforeEach(() => {
    landed = [];
    write = vi.fn(async ([item]: Item[]) => {
      const texts: Record<string, string> = {};
      for (const [mime, blob] of Object.entries(item!.data)) texts[mime] = await (await blob).text();
      landed.push(texts);
    });
    vi.stubGlobal('ClipboardItem', class { constructor(readonly data: Item['data']) {} });
    vi.stubGlobal('navigator', { clipboard: { write } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('writes a MIME that already carries the web prefix under that name', async () => {
    await writeOsClipboard({ [WEASEL_CLIPBOARD_MIME_WEB]: 'json', 'text/plain': 'text' });
    expect(landed).toEqual([{ [WEASEL_CLIPBOARD_MIME_WEB]: 'json', 'text/plain': 'text' }]);
  });

  it('writes a type given in both spellings once', async () => {
    await writeOsClipboard({ [WEASEL_CLIPBOARD_MIME]: 'bare', [WEASEL_CLIPBOARD_MIME_WEB]: 'web' });
    expect(landed).toEqual([{ [WEASEL_CLIPBOARD_MIME_WEB]: 'web' }]);
  });

  it('retries nothing for a copy whose flavor rejects after a newer copy', async () => {
    let reject!: (reason: Error) => void;
    const older = writeOsClipboard({ 'image/svg+xml': new Promise<string>((_, no) => { reject = no; }), 'text/plain': 'A' });
    await writeOsClipboard({ 'text/plain': 'B' });
    reject(new Error('warm failed'));
    await older;
    expect(landed).toEqual([{ 'text/plain': 'B' }]);
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('does not land a copy whose flavor resolves after a newer copy', async () => {
    let resolve!: (text: string) => void;
    const older = writeOsClipboard({ 'image/svg+xml': new Promise<string>((yes) => { resolve = yes; }), 'text/plain': 'A' });
    await writeOsClipboard({ 'text/plain': 'B' });
    resolve('<svg/>');
    await older;
    expect(landed).toEqual([{ 'text/plain': 'B' }]);
    expect(write).toHaveBeenCalledTimes(2);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { createInputRecorder, type RecordedPaste } from './recorder';
import { deserializeRecording, serializeRecording } from './recordingIO';
import { replayRecording } from './replay';

/** A clipboard as a paste event carries one: string flavors by type, and files. */
function clipboard(strings: Record<string, string>, files: File[] = []): DataTransfer {
  const types = [...Object.keys(strings), ...(files.length ? ['Files'] : [])];
  return { types, files, getData: (type: string) => strings[type] ?? '' } as unknown as DataTransfer;
}

/** A live paste on `on`, which a binding takes when `take` is set, as the dispatcher's paste channel does. */
function paste(on: EventTarget, data: DataTransfer, take: boolean): void {
  const e = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'clipboardData', { value: data });
  const taker = (ev: Event) => { if (take) ev.preventDefault(); };
  window.addEventListener('paste', taker);
  on.dispatchEvent(e);
  window.removeEventListener('paste', taker);
}

const bytesOf = (blob: Blob): Promise<number[]> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve([...new Uint8Array(reader.result as ArrayBuffer)]);
  reader.onerror = () => reject(reader.error);
  reader.readAsArrayBuffer(blob);
});

describe('a recorded paste', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('keeps a paste a binding took, with its clipboard copied while it was readable, and drops one no binding took', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const recorder = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    recorder.start();
    const image = new File([new Uint8Array([1, 2, 3])], 'dot.png', { type: 'image/png' });
    paste(document.body, clipboard({ 'text/plain': 'hello' }, [image]), true);
    paste(document.body, clipboard({ 'text/plain': 'ignored' }), false);
    const { events } = recorder.stop();
    expect(events).toHaveLength(1);
    const [kept] = events as [RecordedPaste];
    expect(kept.type).toBe('paste');
    expect(kept.items).toEqual([
      { kind: 'string', type: 'text/plain', data: 'hello' },
      { kind: 'file', type: 'image/png', name: 'dot.png', file: image },
    ]);
  });

  it('leaves out a paste into a text field, which the field owns', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('input'));
    const recorder = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    recorder.start();
    paste(field, clipboard({ 'text/plain': 'typed' }), true);
    expect(recorder.stop().events).toEqual([]);
  });

  it('replays as a bubbling, cancelable paste carrying the same clipboard, its files included', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const image = new File([new Uint8Array([9, 8])], 'dot.png', { type: 'image/png' });
    const heard: { bubbles: boolean; cancelable: boolean; text: string; files: File[] }[] = [];
    const listen = (e: Event) => {
      const cd = (e as ClipboardEvent).clipboardData!;
      heard.push({ bubbles: e.bubbles, cancelable: e.cancelable, text: cd.getData('text/plain'), files: [...cd.files] });
    };
    window.addEventListener('paste', listen);
    await replayRecording({
      version: 1, startedAt: '', viewport: { width: 0, height: 0 }, scene: null,
      events: [{
        type: 'paste', t: 0, target: 'other',
        items: [{ kind: 'string', type: 'text/plain', data: 'hello' }, { kind: 'file', type: 'image/png', name: 'dot.png', file: image }],
      }],
    }, { canvas, mode: 'flush' });
    window.removeEventListener('paste', listen);
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatchObject({ bubbles: true, cancelable: true, text: 'hello' });
    expect(heard[0]!.files.map((f) => [f.name, f.type])).toEqual([['dot.png', 'image/png']]);
  });

  it('keeps a pasted file through save and load', async () => {
    const image = new File([new Uint8Array([137, 80, 78, 71, 0, 255])], 'dot.png', { type: 'image/png' });
    const blob = await serializeRecording({
      version: 1, startedAt: '', viewport: { width: 0, height: 0 }, scene: null,
      events: [{ type: 'paste', t: 3, target: 'other', items: [{ kind: 'file', type: 'image/png', name: 'dot.png', file: image }] }],
    });
    const back = await deserializeRecording(blob);
    const item = (back.events[0] as RecordedPaste).items[0]!;
    expect(item.kind).toBe('file');
    if (item.kind !== 'file') return;
    expect([item.name, item.type]).toEqual(['dot.png', 'image/png']);
    expect(await bytesOf(item.file)).toEqual([137, 80, 78, 71, 0, 255]);
  });

  it('refuses a file whose paste holds clipboard items it cannot read, saying which event', async () => {
    const read = (items: unknown) => deserializeRecording(new Blob([JSON.stringify({
      version: 1, startedAt: '', viewport: { width: 0, height: 0 }, scene: null, events: [{ type: 'paste', t: 0, target: 'other', items }],
    })]));
    for (const items of [undefined, 'text', [{ kind: 'string', type: 'text/plain' }], [{ kind: 'file', type: 'image/png', name: 'a', data: '%%' }], [{ kind: 'url', type: 'x', data: '' }]]) {
      await expect(read(items)).rejects.toThrow('its event 1');
    }
  });
});

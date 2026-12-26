import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from './fileIO';

describe('downloadBlob', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('clicks a detached-after anchor naming the file, and revokes its URL once the download has started', () => {
    vi.useFakeTimers();
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clicked: { href: string; download: string; attached: boolean }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download, attached: this.isConnected });
    });
    const blob = new Blob(['hi']);
    downloadBlob(blob, 'label.lbx');
    expect(create).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([{ href: 'blob:x', download: 'label.lbx', attached: true }]);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });

  it('saves a name holding a path separator or another character a file system refuses with a hyphen in its place', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    downloadBlob(new Blob([]), 'art - Q3/Q4: draft?.png');
    downloadBlob(new Blob([]), 'a\\b<c>|"d"*\u0007.svg');
    expect(names).toEqual(['art - Q3-Q4- draft-.png', 'a-b-c---d---.svg']);
  });

  it.each([
    ['CON.json', 'CON-.json'],
    ['nul', 'nul-'],
    ['Aux.tar.gz', 'Aux-.tar.gz'],
    ['prn .txt', 'prn- .txt'],
    ['com1.svg', 'com1-.svg'],
    ['LPT².svg', 'LPT²-.svg'],
    ['CONSOLE.json', 'CONSOLE.json'],
    ['COM10.json', 'COM10.json'],
    ['my.con', 'my.con'],
    ['Draft. .', 'Draft---'],
    ['...', '---'],
    ['.gitignore', '-gitignore'],
    [' notes.txt', '-notes.txt'],
    ['   ', '---'],
    ['. .', '---'],
    ['', 'download'],
    ['\u00a0a.txt\u3000', '-a.txt-'],
    ['a\u200bb\u202e.txt', 'a-b-.txt'],
    ['\u{1f468}\u200d\u{1f469}.png', '\u{1f468}\u200d\u{1f469}.png'],
    ['backup~1.txt', 'backup-1.txt'],
    ['a\ufffeb', 'a-b'],
    [' con.txt', '-con.txt'],
    [`${'図'.repeat(100)}.json`, `${'図'.repeat(78)}.json`],
    [`${'a'.repeat(235)}.svg`, `${'a'.repeat(235)}.svg`],
    [`${'a'.repeat(236)}.svg`, `${'a'.repeat(235)}.svg`],
    [`${'a'.repeat(230)}\u{1f468}\u200d\u{1f469}`, 'a'.repeat(230)],
    [`${'a'.repeat(238)} b`, `${'a'.repeat(238)}-`],
  ])('saves %j, whatever Windows would make of it, as %j', (given, saved) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    downloadBlob(new Blob([]), given);
    expect(names).toEqual([saved]);
  });

  it('downloads from a script that runs before the document has a body, and still revokes its URL', () => {
    vi.useFakeTimers();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const attached: boolean[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      attached.push(this.isConnected);
    });
    const body = document.body;
    body.remove();
    try {
      downloadBlob(new Blob([]), 'early.txt');
    } finally {
      document.documentElement.appendChild(body);
    }
    expect(attached).toEqual([true]);
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });
});

describe('pickFile', () => {
  let pickFile: typeof import('./fileIO').pickFile;
  beforeEach(async () => {
    vi.resetModules();
    ({ pickFile } = await import('./fileIO'));
  });

  it('resolves null at once, with a warning, when called without a user gesture to open the picker', async () => {
    vi.stubGlobal('navigator', { ...navigator, userActivation: { isActive: false, hasBeenActive: true } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    await expect(pickFile('.json')).resolves.toBeNull();
    expect(click).not.toHaveBeenCalled();
    expect(document.querySelector('input[type=file]')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('user gesture'));
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('resolves null and removes its input when the picker is canceled', async () => {
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      this.dispatchEvent(new Event('cancel'));
    });
    await expect(pickFile('.json')).resolves.toBeNull();
    expect(document.querySelector('input[type=file]')).toBeNull();
    vi.restoreAllMocks();
  });

  it('leaves a pick pending when the window regains focus with no file chosen and no cancel event', async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    let settled = false;
    void pickFile('.json').then(() => { settled = true; });
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(settled).toBe(false);
    expect(document.querySelector('input[type=file]')).not.toBeNull();
    document.querySelector('input[type=file]')!.dispatchEvent(new Event('cancel'));
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('resolves the file of the first pick of a page when its change comes long after the window regains focus', async () => {
    vi.useFakeTimers();
    const file = new File(['x'], 'a.json');
    let input: HTMLInputElement | null = null;
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      input = this;
    });
    const picked = pickFile('.json');
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(5000);
    Object.defineProperty(input!, 'files', { value: [file] });
    input!.dispatchEvent(new Event('change'));
    await expect(picked).resolves.toBe(file);
    expect(document.querySelector('input[type=file]')).toBeNull();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('resolves null, with a warning, for a second pick in one click, and opens again once the first settles', async () => {
    const inputs: HTMLInputElement[] = [];
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      inputs.push(this);
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = pickFile('.json');
    await expect(pickFile('.json')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(inputs).toHaveLength(1);
    inputs[0]!.dispatchEvent(new Event('cancel'));
    await expect(first).resolves.toBeNull();
    const third = pickFile('.json');
    expect(inputs).toHaveLength(2);
    inputs[1]!.dispatchEvent(new Event('cancel'));
    await expect(third).resolves.toBeNull();
    vi.restoreAllMocks();
  });

  it.each(['pointerdown', 'keydown'])('opens again on a later %s though the last pick never reported', async (type) => {
    const inputs: HTMLInputElement[] = [];
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      inputs.push(this);
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const listen = vi.spyOn(window, 'addEventListener');
    const unreported = pickFile('.json');
    // A script cannot dispatch a trusted event, so the listener is handed one.
    const heard = listen.mock.calls.find(([t]) => t === type)![1] as (e: { isTrusted: boolean }) => void;
    heard({ isTrusted: false });
    await expect(pickFile('.json')).resolves.toBeNull();
    heard({ isTrusted: true });
    const file = new File(['x'], 'a.json');
    const second = pickFile('.json');
    expect(inputs).toHaveLength(2);
    // The first may still report, and leaves the second's hold alone.
    inputs[0]!.dispatchEvent(new Event('cancel'));
    await expect(unreported).resolves.toBeNull();
    await expect(pickFile('.json')).resolves.toBeNull();
    Object.defineProperty(inputs[1]!, 'files', { value: [file] });
    inputs[1]!.dispatchEvent(new Event('change'));
    await expect(second).resolves.toBe(file);
    vi.restoreAllMocks();
  });

  it.each(['click', 'pointerdown'])('after a pick made in a %s, opens again on a click no press made', async (type) => {
    vi.useFakeTimers();
    const open = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const listen = vi.spyOn(window, 'addEventListener');
    const button = document.body.appendChild(document.createElement('button'));
    button.addEventListener(type, () => void pickFile('.json'), { once: true });
    button.dispatchEvent(new Event(type));
    expect(open).toHaveBeenCalledTimes(1);
    // A script cannot dispatch a trusted event, so the listener is handed one.
    const click = listen.mock.calls.find(([t]) => t === 'click')![1] as (e: { isTrusted: boolean }) => void;
    // The pick's own gesture sends one more click: a label's in the same task, or a press's in a later one.
    if (type === 'pointerdown') vi.runAllTimers();
    click({ isTrusted: true });
    vi.runAllTimers();
    await expect(pickFile('.json')).resolves.toBeNull();
    click({ isTrusted: true });
    void pickFile('.json');
    expect(open).toHaveBeenCalledTimes(2);
    button.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
});

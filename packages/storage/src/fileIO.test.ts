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

  it('resolves null and removes its input when the window regains focus with no file chosen and no cancel event', async () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const picked = pickFile('.json');
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    await expect(picked).resolves.toBeNull();
    expect(document.querySelector('input[type=file]')).toBeNull();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('still resolves the file when its change follows the window regaining focus', async () => {
    vi.useFakeTimers();
    const file = new File(['x'], 'a.json');
    let input: HTMLInputElement | null = null;
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      input = this;
    });
    const picked = pickFile('.json');
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(100);
    Object.defineProperty(input!, 'files', { value: [file] });
    input!.dispatchEvent(new Event('change'));
    await expect(picked).resolves.toBe(file);
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('waits past the focus fallback for a slow change once the browser has been seen to fire cancel', async () => {
    let input: HTMLInputElement | null = null;
    const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
      this.dispatchEvent(new Event('cancel'));
    });
    await expect(pickFile('.json')).resolves.toBeNull();
    click.mockImplementation(function (this: HTMLInputElement) { input = this; });
    vi.useFakeTimers();
    const file = new File(['x'], 'a.json');
    const picked = pickFile('.json');
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(2000);
    Object.defineProperty(input!, 'files', { value: [file] });
    input!.dispatchEvent(new Event('change'));
    await expect(picked).resolves.toBe(file);
    expect(document.querySelector('input[type=file]')).toBeNull();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
});

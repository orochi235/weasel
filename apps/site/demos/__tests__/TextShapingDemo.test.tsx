import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TextShapingDemo } from '../TextShapingDemo';

const FONTS = resolve('apps/site/assets/fonts');

describe('TextShapingDemo', () => {
  beforeEach(() => {
    // jsdom fetches nothing from the dev server: answer each face's URL from the file it names.
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const bytes = readFileSync(resolve(FONTS, basename(String(url))));
      return { ok: true, status: 200, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  const shapedCount = () => Number(screen.getByLabelText('shaped glyphs').textContent);

  it('shapes the Devanagari conjunct into fewer glyphs than its characters', async () => {
    render(<TextShapingDemo />);
    await waitFor(() => expect(shapedCount()).toBeGreaterThan(0), { timeout: 10_000 });
    fireEvent.click(screen.getByRole('radio', { name: 'क्ष' }));
    expect(shapedCount()).toBeLessThan([...'क्ष'].length);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shapes an Arabic word in the Arabic face', async () => {
    render(<TextShapingDemo />);
    await waitFor(() => expect(shapedCount()).toBeGreaterThan(0), { timeout: 10_000 });
    fireEvent.click(screen.getByRole('radio', { name: 'سلام' }));
    expect(shapedCount()).toBe(4);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the error when a face fails to download, rather than shaping the error page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false, status: 404, arrayBuffer: async () => new TextEncoder().encode('<!doctype html>Not found').buffer,
    })));
    render(<TextShapingDemo />);
    expect((await screen.findByRole('alert', {}, { timeout: 10_000 })).textContent).toContain('404');
    expect(screen.getByLabelText('shaped glyphs').textContent).not.toMatch(/\d/);
  });

  it('leaves the samples of a face that loaded working when the other face fails', async () => {
    const real = vi.mocked(fetch).getMockImplementation()!;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => (String(url).includes('arabic')
      ? { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }
      : real(url, init))));
    render(<TextShapingDemo />);
    await waitFor(() => expect(shapedCount()).toBeGreaterThan(0), { timeout: 10_000 });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'سلام' }));
    expect(screen.getByRole('alert').textContent).toContain('404');
    expect(screen.getByLabelText('shaped glyphs').textContent).not.toMatch(/\d/);
    fireEvent.click(screen.getByRole('radio', { name: 'क्ष' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(shapedCount()).toBeGreaterThan(0);
  });

  it('shows a loading state rather than a zero count while the faces download', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<TextShapingDemo />);
    expect(screen.getByLabelText('shaped glyphs').textContent).toBe('loading…');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('aborts both font requests when it unmounts', () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => new Promise<never>(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    const { unmount } = render(<TextShapingDemo />);
    const signals = fetchMock.mock.calls.map(([, init]) => init?.signal);
    expect(signals).toHaveLength(2);
    expect(signals.every((sig) => sig?.aborted === false)).toBe(true);
    unmount();
    expect(signals.every((sig) => sig?.aborted === true)).toBe(true);
  });
});

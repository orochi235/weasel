import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Export from '@weasel-js/export';

const exportRegions = vi.hoisted(() => vi.fn());
vi.mock('@weasel-js/export', async (actual) => {
  const real = await actual<typeof Export>();
  exportRegions.mockImplementation(real.exportRegions);
  return { ...real, exportRegions };
});

const { ExportDemo } = await import('../ExportDemo');

describe('ExportDemo', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it('lists png and the svg format it registers', () => {
    render(<ExportDemo />);
    expect(screen.getByRole('radio', { name: 'PNG Image' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'SVG Document' })).toBeTruthy();
  });

  it('writes the page as SVG and offers it as a download', async () => {
    render(<ExportDemo />);
    fireEvent.click(screen.getByRole('radio', { name: 'SVG Document' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    const link = await screen.findByRole('link', { name: /Download page\.svg/ }, { timeout: 10_000 });
    expect(link.getAttribute('download')).toBe('page.svg');
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]![0] as Blob;
    expect(blob.type).toBe('image/svg+xml');
    expect(await blob.text()).toContain('#a48bd4');
  });

  it('has no selection region until something is selected', () => {
    render(<ExportDemo />);
    fireEvent.click(screen.getByRole('radio', { name: 'Selection' }));
    expect(screen.getByRole('button', { name: 'Export' }).hasAttribute('disabled')).toBe(true);
  });

  it('drops the last download when the next export fails', async () => {
    render(<ExportDemo />);
    fireEvent.click(screen.getByRole('radio', { name: 'SVG Document' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    await screen.findByRole('link', { name: /Download page\.svg/ }, { timeout: 10_000 });

    exportRegions.mockRejectedValueOnce(new Error('no encoder'));
    fireEvent.click(screen.getByRole('radio', { name: 'PNG Image' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Export' })); });
    expect(screen.getByRole('alert').textContent).toBe('no encoder');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('offers the latest export when an earlier one settles after it', async () => {
    let finishFirst!: (b: Blob) => void;
    exportRegions.mockImplementationOnce(() => new Promise<Blob>((r) => { finishFirst = r; }));
    exportRegions.mockImplementationOnce(async () => new Blob(['<svg/>'], { type: 'image/svg+xml' }));
    render(<ExportDemo />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Export' })); });
    fireEvent.click(screen.getByRole('radio', { name: 'SVG Document' }));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Export' })); });
    await act(async () => { finishFirst(new Blob(['png'], { type: 'image/png' })); });
    expect(screen.getByRole('link').getAttribute('download')).toBe('page.svg');
  });
});

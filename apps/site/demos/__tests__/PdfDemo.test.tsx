import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const exportRegionsPdf = vi.fn();
vi.mock('@weasel-js/pdf/export', () => ({ exportRegionsPdf: (...a: unknown[]) => exportRegionsPdf(...a) }));

const { PAGE_OUTLINES, PAGES, PdfDemo } = await import('../PdfDemo');

describe('PdfDemo', () => {
  it('withdraws the previous download when a later write fails', async () => {
    render(<PdfDemo />);
    exportRegionsPdf.mockResolvedValueOnce(new Blob(['%PDF']));
    await act(async () => { fireEvent.click(screen.getByText('Write PDF')); });
    expect(screen.getByText(/shapes\.pdf/)).toBeTruthy();
    exportRegionsPdf.mockRejectedValueOnce(new Error('no fonts'));
    await act(async () => { fireEvent.click(screen.getByText('Write PDF')); });
    expect(screen.getByRole('alert').textContent).toContain('no fonts');
    expect(screen.queryByText(/shapes\.pdf/)).toBeNull();
  });

  it('outlines in world space exactly the pages it exports, a screen pixel wide at any zoom', async () => {
    render(<PdfDemo />);
    exportRegionsPdf.mockResolvedValueOnce(new Blob(['%PDF']));
    await act(async () => { fireEvent.click(screen.getByText('Write PDF')); });
    expect(exportRegionsPdf.mock.calls.at(-1)![1]).toBe(PAGES);
    const view = { x: -40, y: 10, scale: { x: 3, y: 3 } }, dims = { width: 200, height: 260, dpr: 1 };
    const cmds = PAGE_OUTLINES.draw(null, view, dims);
    expect(cmds.map((c) => c.kind === 'path' && c.path)).toEqual(
      PAGES.map(({ x, y, width, height }) => ({ kind: 'rect', x, y, width, height })),
    );
    for (const c of cmds) expect(c.kind === 'path' && c.stroke?.width).toEqual({ px: 1 });
  });
});

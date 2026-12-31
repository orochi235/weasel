import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within, waitFor } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { addPage, documentOf, movePage, placedPagesOf, removePage, renamePage, type Scene } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider } from '@weasel-js/routing/react';
import type { ExportScene } from '@weasel-js/export';
import { App } from './App';
import { chartPrefs } from './prefs';
import { withIcons } from './testIcons';
import { defaultToastQueue } from '@weasel-js/ui/components/Toast';

const saved = vi.hoisted(() => [] as { blob: Blob; name: string }[]);
type Heard = { onDiagnostic?: (d: { kind: string; subject: string; message: string }) => void };
const png = vi.hoisted(() => vi.fn(async (_scene: unknown, _page: unknown, opts: { scale: number } & Heard) =>
  new Blob([`png@${opts.scale}`], { type: 'image/png' })));
const pdf = vi.hoisted(() => vi.fn(async (_scene: unknown, _pages: readonly unknown[], _opts?: Heard) =>
  new Blob(['%PDF'], { type: 'application/pdf' })));

/** What a page export was handed as its page or pages, read from the scene it was handed. */
const readPages = (call: readonly unknown[]): unknown => {
  const [scene, pages] = call as [ExportScene, unknown];
  return typeof pages === 'function' ? (pages as (doc: ExportScene) => unknown)(documentOf(scene)) : pages;
};
const noPages = vi.hoisted(() => ({ on: false }));
const between = vi.hoisted(() => ({ on: false }));
const svgRename = vi.hoisted(() => ({ on: false, cleanup: () => {} }));
const svgWarns = vi.hoisted(() => ({ on: false }));

vi.mock('@weasel-js/storage', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/storage')>()),
  downloadBlob: (blob: Blob, name: string) => { saved.push({ blob, name }); },
}));
// jsdom has no WebGL2 to draw a PNG with; the SVG export runs for real, and can be made to warn.
vi.mock('@weasel-js/diagram-formats', async (actual) => {
  const real = await actual<typeof import('@weasel-js/diagram-formats')>();
  return {
    ...real,
    exportPageSvg: (...args: Parameters<typeof real.exportPageSvg>) => {
      if (svgWarns.on) args[2]?.onDiagnostic?.({ kind: 'font', subject: 'serif', message: 'a font this export uses failed to load' });
      if (svgRename.on) {
        const scene = args[0] as Scene<unknown, string>;
        const page = placedPagesOf(scene)[0]!;
        renamePage(scene, page.id, 'Renamed');
        svgRename.cleanup = () => renamePage(scene, page.id, page.name ?? 'Page 1');
      }
      return real.exportPageSvg(...args);
    },
    exportPagePng: png,
    exportPagesPdf: pdf,
  };
});
vi.mock('./pages/useChartPages', async (actual) => {
  const real = await actual<typeof import('./pages/useChartPages')>();
  return {
    ...real,
    useChartPages: (...args: Parameters<typeof real.useChartPages>) => {
      const pages = real.useChartPages(...args);
      if (noPages.on) return { ...pages, placed: [], current: null, shown: null };
      // The view between pages: no current page, and the one last shown is not the first.
      if (between.on && pages.shown) return { ...pages, current: null, shown: { ...pages.shown, name: 'Last shown' } };
      return pages;
    },
  };
});

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON: () => ({}) },
  );
});
afterEach(async () => {
  // Undone while the app is mounted: unmounting saves the chart under the name it has then, and the next test
  // opens what was saved.
  act(() => { svgRename.cleanup(); });
  svgRename.cleanup = () => {};
  cleanup();
  // The session's last save, run on unmount, lands a task later; clear storage after it.
  await new Promise((resolve) => setTimeout(resolve, 0));
  saved.length = 0;
  png.mockClear();
  pdf.mockClear();
  act(() => { defaultToastQueue.clear(); });
  noPages.on = false;
  between.on = false;
  svgWarns.on = false;
  svgRename.on = false;
  chartPrefs().reset();
  localStorage.clear();
});

const rowsOf = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];

/** File › Export › `row`. */
function exportAs(row: string): void {
  render(<DepRegistryProvider><ActionsProvider><App /></ActionsProvider></DepRegistryProvider>, { wrapper: withIcons });
  act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })); });
  act(() => { fireEvent.click(rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith('Export'))!); });
  act(() => { fireEvent.click(rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith(row))!); });
}

describe('File › Export', () => {
  it('downloads the page as an SVG named for it', async () => {
    exportAs('Page as SVG');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('Page 1.svg');
    expect(saved[0]!.blob.type).toBe('image/svg+xml');
    expect(await saved[0]!.blob.text()).toMatch(/^<svg[^>]* viewBox="0 0 1056 816"/);
  });

  it('uses the same title and filename for an SVG drawn after a rename', async () => {
    svgRename.on = true;
    exportAs('Page as SVG');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('Renamed.svg');
    expect(await saved[0]!.blob.text()).toContain('<title>Renamed</title>');
  });

  it('downloads the page as a PNG at the scale picked, named for the page and the scale', async () => {
    exportAs('Page as PNG (2×)');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('Page 1@2x.png');
    expect(saved[0]!.blob.type).toBe('image/png');
    expect(readPages(png.mock.calls[0]!)).toMatchObject({ name: 'Page 1', x: 0, y: 0 });
    expect(png.mock.calls[0]![2]).toMatchObject({ scale: 2 });
  });

  it('names the PNG for the page as the export drew it, renamed while the export waited', async () => {
    let chart: Scene<unknown, string> | undefined;
    png.mockImplementationOnce(async (scene, page, opts) => {
      chart = scene as Scene<unknown, string>;
      renamePage(chart, placedPagesOf(chart)[0]!.id, 'Renamed');
      readPages([scene, page]);
      return new Blob([`png@${opts.scale}`], { type: 'image/png' });
    });
    exportAs('Page as PNG (2×)');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('Renamed@2x.png');
    // The chart outlives the test: the next reads its page by its first name.
    renamePage(chart!, placedPagesOf(chart!)[0]!.id, 'Page 1');
  });

  it('downloads every page as one PDF', async () => {
    exportAs('Pages as PDF');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('chart.pdf');
    expect(readPages(pdf.mock.calls[0]!)).toEqual([expect.objectContaining({ name: 'Page 1', x: 0, y: 0 })]);
  });

  it('reads additions, deletions, and reorderings before drawing the PDF', async () => {
    let restore = () => {};
    pdf.mockImplementationOnce(async (raw, pages) => {
      const scene = raw as Scene<unknown, string>;
      const [first] = placedPagesOf(scene);
      addPage(scene, { id: 'new', name: 'Added', width: 500, height: 400 });
      addPage(scene, { id: 'other', name: 'Other', width: 500, height: 400 });
      movePage(scene, 'other', 0);
      removePage(scene, first!.id);
      restore = () => { for (let i = 0; i < 4; i++) scene.undo(); };
      expect(readPages([raw, pages])).toEqual([
        expect.objectContaining({ name: 'Other' }),
        expect.objectContaining({ name: 'Added' }),
      ]);
      return new Blob(['%PDF']);
    });
    try {
      exportAs('Pages as PDF');
      await waitFor(() => expect(saved).toHaveLength(1));
    } finally {
      act(restore);
    }
  });

  it('reports what the PDF could not carry', async () => {
    pdf.mockImplementationOnce(async (_scene, _pages, opts) => {
      opts?.onDiagnostic?.({ kind: 'font', subject: 'pdf', message: 'glyph U+1F600' });
      return new Blob(['%PDF']);
    });
    exportAs('Pages as PDF');
    expect(await screen.findByText('Exported with 1 warning')).toBeTruthy();
    expect(screen.getByText('glyph U+1F600')).toBeTruthy();
  });

  it('reports what the SVG could not carry, as the PDF does', async () => {
    svgWarns.on = true;
    exportAs('Page as SVG');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(await screen.findByText('Exported with 1 warning')).toBeTruthy();
    expect(screen.getByText('a font this export uses failed to load')).toBeTruthy();
  });

  it('reports what the PNG could not carry, as the SVG and the PDF do', async () => {
    png.mockImplementationOnce(async (_scene, _page, opts) => {
      opts.onDiagnostic?.({ kind: 'font', subject: 'serif', message: 'a font this export uses failed to load' });
      return new Blob(['png'], { type: 'image/png' });
    });
    exportAs('Page as PNG (1×)');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(await screen.findByText('Exported with 1 warning')).toBeTruthy();
    expect(screen.getByText('a font this export uses failed to load')).toBeTruthy();
  });

  it('draws the page last shown while the view is between pages', async () => {
    between.on = true;
    exportAs('Page as PNG (2×)');
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]!.name).toBe('Last shown@2x.png');
  });

  it('writes no PDF when no page is placed', async () => {
    noPages.on = true;
    exportAs('Pages as PDF');
    await new Promise((r) => setTimeout(r, 0));
    expect(pdf).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
  });
});

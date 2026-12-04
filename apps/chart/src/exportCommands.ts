import { pageName, useCommand, type PlacedPage } from '@weasel-js/core';
import { pageRegionSource, pageRegionsSource } from '@weasel-js/export';
import { exportPagePng, exportPageSvg, exportPagesPdf } from '@weasel-js/diagram-formats';
import { pref, type PrefGroup } from '@weasel-js/prefs';
import { downloadExport, menuRun, type ExportedFile } from '@weasel-js/editor';
import type { ChartScene } from './chartDocument';
import { FORMAT_EXPORT_RUN } from './importExport';
import type { ChartPages } from './pages/useChartPages';

export const EXPORT_ACTIONS = {
  pdf: 'chart.export.pdf', svg: 'chart.export.svg', png1: 'chart.export.png1', png2: 'chart.export.png2', png4: 'chart.export.png4',
} as const;

/** File › Export: the page in view as an image, then the chart in each diagram format. */
export const EXPORT_MENU: PrefGroup = pref.group('', {
  export: pref.group('Export', { page: menuRun(EXPORT_ACTIONS), formats: FORMAT_EXPORT_RUN }, { as: 'menu' }),
});

/** The page an export draws: the one shown (`DocPages.shown`). */
function exportedPage(pages: ChartPages): PlacedPage | undefined {
  return pages.shown ?? undefined;
}

/** Download what `write` makes of the page in view, named for the page; nothing while no page is shown. */
function exportPage(pages: ChartPages, write: (page: PlacedPage, name: string, warn: (message: string) => void) => Promise<ExportedFile>, warningsId: string): void {
  const page = exportedPage(pages);
  if (page === undefined) return;
  void downloadExport((warn) => write(page, pageName(page, page.index), warn), { warningsId, failure: 'Could not export the page' });
}

/** Registers File › Export's commands: every page as one PDF, the page in view as an SVG document, or as a PNG at 1×, 2×, or 4×. */
export function useExportCommands(scene: ChartScene, pages: ChartPages): void {
  usePdfCommand(scene, pages);
  useCommand(EXPORT_ACTIONS.svg, 'Page as SVG…', () => exportPage(pages, async (page, name, warn) => {
    const svg = await exportPageSvg(scene, pageRegionSource(page), { title: name, onDiagnostic: (d) => warn(d.message) });
    return { blob: new Blob([svg], { type: 'image/svg+xml' }), name: `${name}.svg` };
  }, 'chart-export-svg'));
  usePngCommand(scene, pages, 1);
  usePngCommand(scene, pages, 2);
  usePngCommand(scene, pages, 4);
}

function usePngCommand(scene: ChartScene, pages: ChartPages, scale: 1 | 2 | 4): void {
  useCommand(EXPORT_ACTIONS[`png${scale}`], `Page as PNG (${scale}×)`, () => exportPage(pages, async (page, name, warn) => {
    const blob = await exportPagePng(scene, pageRegionSource(page), { scale, onDiagnostic: (d) => warn(d.message) });
    return { blob, name: scale === 1 ? `${name}.png` : `${name}@${scale}x.png` };
  }, 'chart-export-png'));
}

function usePdfCommand(scene: ChartScene, pages: ChartPages): void {
  useCommand(EXPORT_ACTIONS.pdf, 'Pages as PDF…', () => {
    if (pages.placed.length === 0) return;
    void downloadExport(async (warn) => ({
      blob: await exportPagesPdf(scene, pageRegionsSource(pages.placed), { onDiagnostic: (d) => warn(d.message) }),
      name: 'chart.pdf',
    }), { warningsId: 'chart-export-pdf', failure: 'Could not export the pages' });
  });
}

import { pageName, useCommand } from '@weasel-js/core';
import { diagramThemeFrom, rendererMeasure } from '@weasel-js/diagram';
import {
  DIAGRAM_FORMATS, documentFromScene, documentSpecs, formatFitsKinds, readDocument, scenePageKinds, writtenPage, type DiagramFormat,
} from '@weasel-js/diagram-formats';
import type { PrefGroup } from '@weasel-js/prefs';
import { downloadExport, pickFile, reportFileWarnings, menuRun } from '@weasel-js/editor';
import type { ReactElement } from 'react';
import type { ChartScene } from './chartDocument';
import { loadLatestChart, replaceChartWithDocument } from './chartPersistence';
import { can } from './menuBar';
import type { ChartPages } from './pages/useChartPages';
import { CHART_DEFAULT_THEME, chartThemeOf } from './theme/themeCommands';
import { reportFailure } from './reportFailure';
import { getOwn } from '@weasel-js/registry';

export const IMPORT_ACTION = 'chart.import';

const READABLE = DIAGRAM_FORMATS.filter((f) => f.read !== undefined);

/** A format that writes. */
type WritableFormat = DiagramFormat & Required<Pick<DiagramFormat, 'write'>>;

const WRITABLE = DIAGRAM_FORMATS.filter((f): f is WritableFormat => f.write !== undefined);

/** File › Export › As …: one command per format that writes, by format id. */
export const FORMAT_EXPORT_ACTIONS: Readonly<Record<string, string>> =
  Object.fromEntries(WRITABLE.map((f) => [f.id, `chart.export.format.${f.id}`]));

/** File › Export's run of formats. */
export const FORMAT_EXPORT_RUN: PrefGroup = menuRun(FORMAT_EXPORT_ACTIONS);

/** Imports `file` as one undo entry and returns its warnings, or undefined if a newer file was selected. */
export function importChart(scene: ChartScene, file: { name: string; text(): Promise<string> }): Promise<readonly string[] | undefined> {
  return loadLatestChart(scene, async () => readDocument(await file.text(), file.name), ({ document, warnings }) => {
    const theme = diagramThemeFrom(document.theme, CHART_DEFAULT_THEME);
    replaceChartWithDocument(scene, documentSpecs(document, { layer: 'shapes', theme, measure: rendererMeasure }), 'Import');
    return warnings;
  });
}

/** The chart in `format`: the whole chart, or for a one-page format the page in view, named for what it holds. */
export function exportChart(scene: ChartScene, format: WritableFormat, pages: ChartPages): { blob: Blob; name: string; warnings: readonly string[] } {
  const leftOut: string[] = [];
  const page = pages.shown?.id;
  const target = format.onePage ? page ?? pages.placed[0]?.id : undefined;
  const doc = documentFromScene(scene, {
    theme: chartThemeOf(scene),
    warn: (message, pageId) => { if (target === undefined || target === pageId) leftOut.push(message); },
  });
  const out = format.write(doc, page !== undefined ? { page } : {});
  const { text } = out;
  const warnings = [...leftOut, ...out.warnings];
  const written = format.onePage ? writtenPage(doc, page !== undefined ? { page } : {}) : null;
  const index = written === null ? -1 : doc.pages.indexOf(written);
  const base = written === null ? 'chart' : pageName(written, index);
  return { blob: new Blob([text], { type: 'text/plain' }), name: `${base}${format.extensions[0] ?? ''}`, warnings };
}

async function pickAndImport(scene: ChartScene, onReplaced: () => void): Promise<void> {
  const file = await pickFile(READABLE.flatMap((f) => f.extensions).join(','));
  if (file === null) return;
  const warnings = await importChart(scene, file);
  if (warnings === undefined) return;
  onReplaced();
  reportFileWarnings('Imported', warnings, 'chart-import-warnings');
}

// --8<-- [start:format-export]
function FormatExport({ scene, pages, format }: { scene: ChartScene; pages: ChartPages; format: WritableFormat }): null {
  useCommand(getOwn(FORMAT_EXPORT_ACTIONS, format.id)!, `As ${format.name}…`, () => {
    void downloadExport((warn) => {
      const { blob, name, warnings } = exportChart(scene, format, pages);
      warnings.forEach(warn);
      return { blob, name };
    }, { warningsId: 'chart-export-warnings', failure: 'Could not export the chart' });
  }, { enabled: () => can(formatFitsKinds(format, scenePageKinds(scene, format.onePage ? { page: pages.shown?.id } : {}))) });
  return null;
  // --8<-- [end:format-export]
}

/** Registers File › Import… and File › Export's command for every diagram format that writes, each off while the format cannot
 *  hold every kind of page the chart has, or for a one-page format the page in view. `onReplaced` runs once Import has replaced the chart. */
export function ImportExportCommands({ scene, pages, onReplaced }: {
  scene: ChartScene; pages: ChartPages; onReplaced: () => void;
}): ReactElement {
  useCommand(IMPORT_ACTION, 'Import…', () => {
    pickAndImport(scene, onReplaced).catch(reportFailure('Could not import the file'));
  });
  return <>{WRITABLE.map((format) => <FormatExport key={format.id} scene={scene} pages={pages} format={format} />)}</>;
}

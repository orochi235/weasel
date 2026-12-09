import { pageName, type PlacedPage } from '@weasel-js/core';
import {
  exportPages, exportRegions, pickExportOptions, selectionRegion, selectionRegionsSource, type ExportFormat, type ExportOptions,
} from '@weasel-js/export';
import { downloadExport } from '@weasel-js/editor';
import { registerPdfExport } from '@weasel-js/pdf/export';
import { registerSvgExport } from '@weasel-js/svg';
import { DEFAULT_FILENAME } from './docPersistence';
import type { DrawScene } from './drawDocument';
import type { SavedDoc } from './saveSvg';

/** Output pixels per world unit in an exported PNG: 192 to the inch. */
export const PNG_SCALE = 2;

/** Register the export formats draw offers beside core's PNG: SVG and PDF. Returns the disposer. */
export function registerDrawExports(): () => void {
  const svg = registerSvgExport();
  const pdf = registerPdfExport();
  return () => {
    pdf();
    svg();
  };
}

const stem = (filename: string): string => filename.trim().replace(/\.svg$/i, '').trim();
const baseName = (doc: SavedDoc): string => stem(doc.filename) || stem(DEFAULT_FILENAME);

/** The options of draw's own a format may be handed. */
interface DrawExportOptions extends ExportOptions { scale?: number; title?: string }

/** Those of `own` that `format` lists, as `pickExportOptions` reads them: a format that lists none gets none. */
const ownOptionsFor = (format: ExportFormat, own: DrawExportOptions): Partial<DrawExportOptions> =>
  pickExportOptions(format as ExportFormat<DrawExportOptions>, own);

/** Download what `write` makes as `name` in `format`, and toast what it left out or why it failed. */
async function writeExport(
  format: ExportFormat, name: string, doc: SavedDoc, write: (opts: ExportOptions & Record<string, unknown>) => Promise<Blob>,
): Promise<void> {
  const own = ownOptionsFor(format, { scale: PNG_SCALE, title: name });
  await downloadExport(async (warn) => ({
    blob: await write({ ...own, background: doc.backgroundColor, onDiagnostic: (d) => warn(d.message) }),
    name: `${name}.${format.extension}`,
  }), { failure: `The ${format.extension.toUpperCase()} was not exported` });
}

/**
 * Download `pages` in `format`, which takes one page unless it is `multiRegion`:
 * one page is named for the document and the page, several for the document.
 */
export function exportPagesFile(scene: DrawScene, format: ExportFormat, pages: readonly PlacedPage[], doc: SavedDoc): Promise<void> {
  const [only] = pages;
  const name = !format.multiRegion && only ? `${baseName(doc)} - ${pageName(only, only.index)}` : baseName(doc);
  return writeExport(format, name, doc, (opts) => exportPages(scene, pages, format.id, opts));
}

/**
 * Download the box `ids` draw in, in `format`, named for the document, measured in the revision
 * the export draws. Nothing happens when they draw nothing.
 */
export function exportSelectionFile(scene: DrawScene, format: ExportFormat, ids: readonly string[], doc: SavedDoc): Promise<void> {
  const name = `${baseName(doc)} - Selection`;
  if (selectionRegion(scene, ids) === null) return Promise.resolve();
  const { scale } = ownOptionsFor(format, { scale: PNG_SCALE });
  const regions = selectionRegionsSource(ids, { name: 'Selection', ...(scale !== undefined ? { scale } : {}) });
  return writeExport(format, name, doc, (opts) => exportRegions(scene, regions, format.id, opts));
}

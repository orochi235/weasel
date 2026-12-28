import { pageName, type PlacedPage } from '@weasel-js/core';
import {
  exportRegions, pageRegionsSource, pickExportOptions, selectionRegion, selectionRegionsSource, type ExportFormat,
  type ExportOptions, type ExportRegion,
} from '@weasel-js/export';
import { downloadExport } from '@weasel-js/editor';
import { registerPdfExport } from '@weasel-js/pdf/export';
import { registerSvgExport } from '@weasel-js/svg';
import type { DrawScene } from './drawDocument';
import { fileStem, type SavedDoc } from './saveSvg';

/** Output pixels per world unit in an exported PNG: 192 to the inch. */
export const PNG_SCALE = 2;

/** Register the export formats draw offers beside `@weasel-js/export`'s PNG: SVG and PDF. Returns the disposer. */
export function registerDrawExports(): () => void {
  const svg = registerSvgExport();
  const pdf = registerPdfExport();
  return () => {
    pdf();
    svg();
  };
}


/** The options of draw's own a format may be handed. */
interface DrawExportOptions extends ExportOptions { scale?: number; title?: string | ((region: ExportRegion) => string) }

/** Those of `own` that `format` lists, as `pickExportOptions` reads them: a format that lists none gets none. */
const ownOptionsFor = (format: ExportFormat, own: DrawExportOptions): Partial<DrawExportOptions> =>
  pickExportOptions(format as ExportFormat<DrawExportOptions>, own);

/** Download what `write` makes in `format`, titled `title` and named by `nameOf` once written, and toast what it left
 *  out or why it failed. */
async function writeExport(
  format: ExportFormat, title: string, doc: SavedDoc, write: (opts: ExportOptions & Record<string, unknown>) => Promise<Blob>,
  nameOf: () => string = () => title,
  titleOf: DrawExportOptions['title'] = title,
): Promise<void> {
  const own = ownOptionsFor(format, { scale: PNG_SCALE, title: titleOf });
  await downloadExport(async (warn) => {
    const blob = await write({ ...own, background: doc.backgroundColor, onDiagnostic: (d) => warn(d.message) });
    return { blob, name: `${nameOf()}.${format.extension}` };
  }, { failure: `The ${format.extension.toUpperCase()} was not exported` });
}

/**
 * Download `pages` in `format`, which takes one page unless it is `multiRegion`:
 * one page is named for the document and the page, several for the document.
 */
export function exportPagesFile(scene: DrawScene, format: ExportFormat, pages: readonly PlacedPage[], doc: SavedDoc): Promise<void> {
  const nameFor = (named: readonly { readonly name?: string | undefined }[]) => {
    const [only] = named;
    return !format.multiRegion && only?.name !== undefined ? `${fileStem(doc)} - ${only.name}` : fileStem(doc);
  };
  // The export reads the pages from the revision it draws, a later one than `pages` came from if the document changed
  // while it loaded; the file is named from that same read, so a page renamed meanwhile is named anew.
  const source = pageRegionsSource(pages);
  // Named for the pages as the export drew them; a format that never read its regions keeps the name they had.
  let drawn: readonly ExportRegion[] | null = null;
  const title = nameFor(pages.map((page) => ({ name: pageName(page, page.index) })));
  return writeExport(
    format, title, doc,
    (opts) => exportRegions(scene, (read) => (drawn = source(read)), format.id, opts),
    () => (drawn ? nameFor(drawn) : title),
    format.id === 'svg' ? (region) => nameFor([region]) : title,
  );
}

/**
 * Download the box `ids` draw in, in `format`, named for the document, measured in the revision
 * the export draws. Nothing happens when they draw nothing.
 */
export function exportSelectionFile(scene: DrawScene, format: ExportFormat, ids: readonly string[], doc: SavedDoc): Promise<void> {
  const name = `${fileStem(doc)} - Selection`;
  if (selectionRegion(scene, ids) === null) return Promise.resolve();
  const { scale } = ownOptionsFor(format, { scale: PNG_SCALE });
  const regions = selectionRegionsSource(ids, { name: 'Selection', ...(scale !== undefined ? { scale } : {}) });
  return writeExport(format, name, doc, (opts) => exportRegions(scene, regions, format.id, opts));
}

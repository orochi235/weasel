import { placedPagesOf } from '@weasel-js/core';
import { downloadBlob, paperKeyOf } from '@weasel-js/editor';
import { exportDocumentSvg } from '@weasel-js/svg';
import { DEFAULT_FILENAME, isDefaultBackground } from './docPersistence';
import type { DrawScene } from './drawDocument';
import { reportSaveFailure, reportSvgWarnings } from './fileNotices';
import { PAPER_SIZES } from './paperSizes';
import { LEGACY_DRAW_NAMESPACES } from './svgLegacy';

/** The document state a saved file carries beside the scene. */
export interface SavedDoc {
  filename: string;
  backgroundColor: string;
}

const baseName = (doc: SavedDoc): string => (doc.filename.trim() || DEFAULT_FILENAME).replace(/\.svg$/i, '');

/**
 * The document, every page, as an SVG file. The first page's paper size rides as `wd:paperSize`, when it is
 * one draw offers, for readers from before pages; a white background is left out.
 */
export function documentSvgOf(scene: DrawScene, doc: SavedDoc, onWarn: (w: string) => void = () => {}): Promise<string> {
  const first = placedPagesOf(scene)[0];
  const paperSize = first ? paperKeyOf(first, PAPER_SIZES) : null;
  return exportDocumentSvg(scene, {
    title: doc.filename.trim() || DEFAULT_FILENAME,
    background: isDefaultBackground(doc.backgroundColor) ? null : doc.backgroundColor,
    namespaces: LEGACY_DRAW_NAMESPACES,
    documentMeta: { wd: { attrs: { ...(paperSize ? { paperSize } : {}), units: 'px' } } },
    onDiagnostic: (d) => onWarn(d.message),
  });
}

/** Download the document, every page, as an SVG file, and toast what it left out or why it failed. */
export async function saveSvgFile(scene: DrawScene, doc: SavedDoc): Promise<void> {
  const warnings: string[] = [];
  try {
    const svg = await documentSvgOf(scene, doc, (w) => warnings.push(w));
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${baseName(doc)}.svg`);
  } catch (err) {
    reportSaveFailure(err);
    return;
  }
  reportSvgWarnings('Saved', warnings);
}

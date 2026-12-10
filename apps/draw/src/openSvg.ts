import { onePage, placedPagesOf, replacePages } from '@weasel-js/core';
import { DEFAULT_PAPER, isPaperKey, paperSize, pickFile } from '@weasel-js/editor';
import {
  addSvgDrafts, parseSvg, svgDocumentBackground, svgDocumentPages, svgNodesToKitDrafts,
  type ParseResult, type SvgSceneDraft,
} from '@weasel-js/svg';
import { setBackground } from './docBackground';
import { DEFAULT_BG_COLOR } from './docPersistence';
import type { DrawScene } from './drawDocument';
import { reportSvgUnread, reportSvgWarnings } from './fileNotices';
import { PAPER_SIZES } from './paperSizes';
import { svgOpenOrder } from './svgOpenOrder';
import { LEGACY_DRAW_NAMESPACES, legacyPaperSize, withLegacyDrawMeta } from './svgLegacy';

type OnWarn = (warning: ParseResult['warnings'][number]) => void;

/** The document-level state an opened file sets outside the scene's history. */
export interface OpenedSvg {
  filename: string;
}

/** Thrown by Open and Import for text that is not an SVG document, before the scene is touched. */
export class UnreadableSvgError extends Error {}

/** `text` parsed, a file from before the kit's scene vocabulary read as one written with it. */
function parseDrafts(scene: DrawScene, text: string, onWarn: OnWarn): { parsed: ParseResult; drafts: SvgSceneDraft[] } {
  const read = parseSvg(text, { namespaces: LEGACY_DRAW_NAMESPACES, keepHidden: true });
  if (read.error !== undefined) throw new UnreadableSvgError(read.error);
  for (const w of read.warnings) onWarn(w);
  const parsed = withLegacyDrawMeta(read);
  return { parsed, drafts: svgNodesToKitDrafts(parsed, () => scene.mintId()) };
}

/** Call inside a batch: `drafts` on the default layer, each root on the page the file saved it on with
 *  `keepPages`, and otherwise on the page holding it. */
const addDrafts = (scene: DrawScene, drafts: readonly SvgSceneDraft[], keepPages: boolean): void => {
  addSvgDrafts(scene, drafts, { layer: 'default', pages: keepPages });
};

/** The pages a file lists, else one page of the paper size it declares, else none. */
function pagesOf(parsed: ParseResult) {
  const paper = legacyPaperSize(parsed);
  return svgDocumentPages(parsed) ?? (isPaperKey(paper, PAPER_SIZES) ? [...onePage(paperSize(paper)).pages] : undefined);
}

/**
 * Open an SVG file as the document: the scene's nodes are removed and the
 * file's take their place, and the background becomes the file's, or white
 * when it has none, in one undo entry. The document takes the file's
 * name, which undo leaves, and the pages it
 * lists; a file listing none is one page of the paper size it declares, or of
 * the document's first page's size when it declares none. `beforeReplace` runs
 * once the file has been read, just before the document is replaced. Text that
 * is not an SVG document throws `UnreadableSvgError` with the document untouched.
 */
export function openSvgText(
  scene: DrawScene,
  text: string,
  fileName: string,
  onWarn: OnWarn = () => {},
  beforeReplace: () => void = () => {},
): OpenedSvg {
  const { parsed, drafts } = parseDrafts(scene, text, onWarn);
  const listed = pagesOf(parsed);
  const pages = listed ? { pages: listed } : onePage(placedPagesOf(scene)[0] ?? paperSize(DEFAULT_PAPER));
  beforeReplace();
  scene.batch('Open', () => {
    replacePages(scene, pages);
    addDrafts(scene, drafts, true);
    setBackground(scene, svgDocumentBackground(parsed) ?? DEFAULT_BG_COLOR);
  });
  return { filename: fileName };
}

/**
 * Add an SVG file's nodes on top of the document's own, in one undo entry.
 * The document keeps its name, pages, and background. Text that is not an SVG
 * document throws `UnreadableSvgError` and adds nothing.
 */
export function importSvgText(scene: DrawScene, text: string, onWarn: OnWarn = () => {}): void {
  const { drafts } = parseDrafts(scene, text, onWarn);
  scene.batch('Import SVG', () => addDrafts(scene, drafts, false));
}

/** Where an opened file lands: the scene, and the document state beside it. */
export interface OpenSvgTarget {
  scene: DrawScene;
  setFilename(name: string): void;
  /** Fit the view to the document's first page, once it has been replaced. */
  showFirstPage(): void;
  /** Leave the open mode before the document is replaced, so its session closes on the old one. */
  leaveMode(): void;
}

/**
 * Pick an SVG file and hand `read` its text and name. Every way it can fail to be read toasts, as a failed
 * Save does: text that is not an SVG document says so, and anything else gives its own message. The
 * file's name once read, or null when the picker was canceled or the file was not read.
 */
async function pickAndRead(did: 'opened' | 'imported', read: (text: string, name: string) => void, current = () => true): Promise<string | null> {
  const file = await pickFile('.svg,image/svg+xml');
  if (!file || !current()) return null;
  try {
    const text = await file.text();
    if (!current()) return null;
    read(text, file.name);
    return file.name;
  } catch (err) {
    if (!current()) return null;
    const why = err instanceof Error ? err.message : String(err);
    reportSvgUnread(did, file.name, err instanceof UnreadableSvgError ? `It is not an SVG document: ${why}` : why);
    return null;
  }
}

/**
 * Pick an SVG file and open it as the document, with a toast for what it
 * could not read. A canceled picker, or a file that was not read, changes nothing.
 */
export async function openSvgFile(target: OpenSvgTarget): Promise<void> {
  const warnings: string[] = [];
  const current = svgOpenOrder(target.scene).take();
  const name = await pickAndRead('opened', (text, picked) => {
    openSvgText(target.scene, text, picked, (w) => warnings.push(w), () => target.leaveMode());
  }, current);
  if (name === null || !current()) return;
  reportSvgWarnings('Opened', warnings);
  target.setFilename(name);
  target.showFirstPage();
}

/**
 * Pick an SVG file and add it to the document, with a toast for what it
 * could not read. A canceled picker, or a file that was not read, changes nothing.
 */
export async function importSvgFile(scene: DrawScene): Promise<void> {
  const warnings: string[] = [];
  if (await pickAndRead('imported', (text) => importSvgText(scene, text, (w) => warnings.push(w))) === null) return;
  reportSvgWarnings('Imported', warnings);
}

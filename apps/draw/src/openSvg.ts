import { onePage, placedPagesOf, replacePages } from '@weasel-js/core';
import { DEFAULT_PAPER, isPaperKey, paperSize, pickFile } from '@weasel-js/editor';
import {
  addSvgDrafts, parseSvg, svgDocumentBackground, svgDocumentPageLayout, svgDocumentPages, svgNodesToKitDrafts,
  type ParseResult, type SvgSceneDraft,
} from '@weasel-js/svg';
import { setBackground } from './docBackground';
import { DEFAULT_BG_COLOR } from './docPersistence';
import type { DrawScene } from './drawDocument';
import { reportSvgUnread, reportSvgWarnings } from './fileNotices';
import { PAPER_SIZES } from './paperSizes';
import { documentReplacements, svgOpenOrder } from './svgOpenOrder';
import { LEGACY_DRAW_NAMESPACES, legacyPaperSize, withLegacyDrawMeta } from './svgLegacy';

type OnWarn = (warning: ParseResult['warnings'][number]) => void;

/** The document-level state an opened file sets outside the scene's history. */
export interface OpenedSvg {
  filename: string;
}

/** Thrown by Open and Import for text that is not an SVG document, before the scene is touched. */
export class UnreadableSvgError extends Error {}

/** `text` parsed, a file from before the kit's scene vocabulary read as one written with it. Without `keepPages` each page
 *  of the file is a group clipped to it, since no page of its own will be there to clip what is on it. */
function parseDrafts(scene: DrawScene, text: string, keepPages: boolean, onWarn: OnWarn): { parsed: ParseResult; drafts: SvgSceneDraft[] } {
  const read = parseSvg(text, { namespaces: LEGACY_DRAW_NAMESPACES, keepHidden: true });
  if (read.error !== undefined) throw new UnreadableSvgError(read.error);
  for (const w of read.warnings) onWarn(w);
  const parsed = withLegacyDrawMeta(read);
  return { parsed, drafts: svgNodesToKitDrafts(parsed, () => scene.mintId(), { pageGroups: !keepPages, onWarn }) };
}

/** Call inside a batch: `drafts` on the default layer, each root on the page the file saved it on with
 *  `keepPages`, and otherwise on the page holding it. */
const addDrafts = (scene: DrawScene, drafts: readonly SvgSceneDraft[], keepPages: boolean, onWarn: OnWarn): void => {
  addSvgDrafts(scene, drafts, { layer: 'default', pages: keepPages, onWarn });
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
  const { parsed, drafts } = parseDrafts(scene, text, true, onWarn);
  const listed = pagesOf(parsed);
  const { pasteboard, ...layout } = svgDocumentPageLayout(parsed);
  const pages = listed ? { pages: listed, layout } : onePage(placedPagesOf(scene)[0] ?? paperSize(DEFAULT_PAPER));
  beforeReplace();
  documentReplacements(scene).advance();
  scene.batch('Open', () => {
    replacePages(scene, pages, pasteboard ? { pasteboard } : {});
    addDrafts(scene, drafts, true, onWarn);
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
  const { drafts } = parseDrafts(scene, text, false, onWarn);
  scene.batch('Import SVG', () => addDrafts(scene, drafts, false, onWarn));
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
 * Save does: text that is not an SVG document says so, and anything else gives its own message. `accept` runs once
 * the picker returns a file, so a canceled picker starts nothing, and returns the check that the request still
 * stands; once it fails, the read is dropped silently. The file's name and that check once read, or null when the
 * picker was canceled, the request lapsed, or the file was not read.
 */
async function pickAndRead(
  did: 'opened' | 'imported',
  read: (text: string, name: string) => void,
  accept: () => () => boolean,
): Promise<{ name: string; current: () => boolean } | null> {
  const file = await pickFile('.svg,image/svg+xml');
  if (!file) return null;
  const current = accept();
  try {
    const text = await file.text();
    if (!current()) return null;
    read(text, file.name);
    return { name: file.name, current };
  } catch (err) {
    if (!current()) return null;
    const why = err instanceof Error ? err.message : String(err);
    reportSvgUnread(did, file.name, err instanceof UnreadableSvgError ? `It is not an SVG document: ${why}` : why);
    return null;
  }
}

/**
 * Pick an SVG file and open it as the document, with a toast for what it
 * could not read. A canceled picker, or a file that was not read, changes nothing. Of the files accepted while
 * others are still reading, the newest opens; New drops them all.
 */
export async function openSvgFile(target: OpenSvgTarget): Promise<void> {
  const warnings: string[] = [];
  const opened = await pickAndRead('opened', (text, picked) => {
    openSvgText(target.scene, text, picked, (w) => warnings.push(w), () => target.leaveMode());
  }, () => svgOpenOrder(target.scene).take());
  if (opened === null || !opened.current()) return;
  reportSvgWarnings('Opened', warnings);
  target.setFilename(opened.name);
  target.showFirstPage();
}

/**
 * Pick an SVG file and add it to the document, with a toast for what it
 * could not read. A canceled picker, or a file that was not read, changes nothing. An import belongs to the
 * document it was chosen for: if New, a landed Open, or a recording's baseline replaces that document while the
 * file is still reading, it adds nothing and reports nothing. An Open that is canceled or cannot be read leaves
 * the document in place, and the import lands; so do two imports pending at once.
 */
export async function importSvgFile(scene: DrawScene): Promise<void> {
  const warnings: string[] = [];
  const imported = await pickAndRead(
    'imported',
    (text) => importSvgText(scene, text, (w) => warnings.push(w)),
    () => documentReplacements(scene).capture(),
  );
  if (imported === null) return;
  reportSvgWarnings('Imported', warnings);
}

import { type GlMat3, mat3, type Rect } from '@weasel-js/geom';
import { holdImageBitmaps, type DrawCommand } from '@weasel-js/renderer';
import { ContentStream } from './content';
import { deflate as zlibDeflate } from './deflate';
import { type PageCtx, pageFlip, writeCommands } from './drawCommands';
import { DocumentFonts } from './fonts/embedFont';
import type { PdfFontSource } from './fonts/fontSource';
import { type Deflater, name, type PdfDict, PdfObjects, type PdfRef, type PdfValue, text } from './objects';
import { PageResources } from './resources';

/** One page of the document: its size in points and the draw commands painted onto it. */
export interface PdfPage {
  width: number;
  height: number;
  commands: readonly DrawCommand[];
  view?: GlMat3;
  /** The page's label, which a viewer shows in place of its number. A page without one is labeled with its number. */
  label?: string;
}

/** A decoded bitmap handed back by the host, for images and paints the PDF cannot express directly. */
export interface RasterPixels {
  width: number;
  height: number;
  /** Straight RGBA, top-down. */
  data: Uint8ClampedArray;
}

/** Settings and host callbacks for `writePdf`; only `fonts` is required. */
export interface WritePdfOptions {
  fonts: PdfFontSource;
  /** Default true: each face carries only the glyphs the document draws. False embeds each face whole. */
  subsetFonts?: boolean;
  title?: string;
  /**
   * The document's language, a BCP 47 tag, written as the catalog's `/Lang`. Text in another
   * language is marked with its own. Left out, it is the language every run of text shares,
   * and the document has none when they do not share one.
   */
  lang?: string;
  /** Default true; unit tests pass false because jsdom realms lack `CompressionStream`. */
  compress?: boolean;
  readPixels?: (image: ImageBitmap | HTMLImageElement) => RasterPixels;
  /**
   * Draws `commands`, which are in the page's frame, in order onto a clear raster of `rect` at `scale`
   * pixels per point. `view` is the page's `PdfPage.view`: what a `world`-unit paint in `commands`
   * resolves through. A command from inside a group comes in one holding the transform, alpha, and color matrix
   * of all the groups around it, and the pixels are placed as they come. For a group with its own `composite`, `commands` are the page up to and including
   * that group, so the raster is the group composited onto what it was drawn over.
   */
  rasterize?: (commands: readonly DrawCommand[], rect: Rect, scale: number, view: GlMat3 | undefined) => Promise<RasterPixels>;
}

/** A glyph or command the writer left out of the file, or a face it could not embed, with the reason. */
export interface PdfSkip {
  kind: 'glyph' | 'command' | 'font';
  detail: string;
}

/** The finished file and everything the writer had to leave out of it. */
export interface PdfResult {
  bytes: Uint8Array;
  skipped: readonly PdfSkip[];
}

/** The catalog's `/PageLabels` number tree, or none when no page has a label. */
function pageLabels(pages: readonly PdfPage[]): PdfDict | undefined {
  if (!pages.some((p) => p.label !== undefined)) return undefined;
  const nums = pages.flatMap((p, i): PdfValue[] => [i, p.label === undefined ? { S: name('D'), St: i + 1 } : { P: text(p.label) }]);
  return { Nums: nums };
}

/** The shortest page side, the finest length a media box written to four decimals holds. */
const MIN_SIDE = 0.0001;

const hasArea = (n: number) => Number.isFinite(n) && n >= MIN_SIDE;

/** One PDF page per entry of `pages`, which must hold at least one, each with a width and height of at least 0.0001. */
export function writePdf(pages: readonly PdfPage[], opts: WritePdfOptions): Promise<PdfResult> {
  return writePdfWith(pages, opts, zlibDeflate);
}

/** `writePdf` with its compressor supplied; tests use it where `CompressionStream` is missing. Not re-exported by the package. */
export async function writePdfWith(
  pages: readonly PdfPage[],
  opts: WritePdfOptions,
  deflate: Deflater,
): Promise<PdfResult> {
  if (pages.length === 0) throw new Error('pdf: a document needs at least one page');
  pages.forEach(({ width, height }, i) => {
    if (!hasArea(width) || !hasArea(height)) {
      throw new Error(`pdf: page ${i + 1} is ${width} by ${height}; a page needs a finite width and height of at least 0.0001`);
    }
  });
  const release = holdImageBitmaps();
  try {
    return await writePages(pages, opts, deflate);
  } finally {
    release();
  }
}

async function writePages(pages: readonly PdfPage[], opts: WritePdfOptions, deflate: Deflater): Promise<PdfResult> {
  const objects = new PdfObjects();
  const catalog = objects.alloc();
  const tree = objects.alloc();
  const info = objects.alloc();
  const skipped: PdfSkip[] = [];
  const kids: PdfRef[] = [];
  const fonts = new DocumentFonts(objects, opts.fonts, opts.subsetFonts !== false, skipped);
  const langs: PageCtx['langs'] = new Map();

  for (const page of pages) {
    const pageRef = objects.alloc();
    const contentRef = objects.alloc();
    const ctx: PageCtx = {
      objects,
      resources: new PageResources(),
      out: new ContentStream(),
      opts,
      fonts,
      skipped,
      view: page.view,
      width: page.width,
      height: page.height,
      trail: [],
      langs,
      dropped: new Map(),
    };
    // Page units are points, origin top left, y down.
    ctx.out.op('cm', ...mat3.toAffine(pageFlip(page)));
    const frame = mat3.identity();
    await writeCommands(ctx, page.commands, { transform: frame, frame, alpha: 1, colorMatrix: null });
    const raw = ctx.out.bytes();
    objects.streamDeflated(contentRef, {}, raw);
    objects.set(pageRef, {
      Type: name('Page'),
      Parent: tree,
      MediaBox: [0, 0, page.width, page.height],
      Contents: contentRef,
      Resources: ctx.resources.dict(),
    });
    kids.push(pageRef);
  }

  const [shared] = langs.size === 1 ? langs.values() : [];
  const lang = opts.lang ?? shared;
  objects.set(catalog, {
    Type: name('Catalog'), Pages: tree, Lang: lang === undefined ? undefined : text(lang), PageLabels: pageLabels(pages),
  });
  objects.set(tree, { Type: name('Pages'), Kids: kids, Count: kids.length });
  objects.set(info, { Producer: text('weasel'), Title: opts.title === undefined ? undefined : text(opts.title) });
  await fonts.finish();
  await objects.settle(opts.compress !== false, deflate);
  return { bytes: objects.serialize(catalog, info), skipped };
}

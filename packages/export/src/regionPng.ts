import { holdImageBitmaps, imageReadsDuring } from '@weasel-js/renderer';
import {
  createRasterSession, planPixelRender, rasterToPng, reportCommandLosses, warmRender, type PixelRenderPlan, type RasterImage,
  type RenderDiagnosticSink,
} from '@weasel-js/core';
import { captureExport, regionsOfOne } from './captureExport';
import { exportReporter } from './exportDiagnostics';
import type { ExportBackground, ExportFormat, ExportOptions, ExportRegionSource, ExportScene } from './exportTypes';
import { regionRenderArgs } from './regionRenderArgs';
import { rasterOfPlan } from './planRaster';

/** Options for {@link exportRegionPng}. */
export interface ExportRegionPngOptions extends Pick<ExportOptions, 'onDiagnostic' | 'strict'> {
  /** Output pixels per world unit: 2 makes an image twice the region's size. */
  scale: number;
  /** The color painted under the region, or a function reading it from the document drawn. Default none: the
   *  image is transparent where nothing is drawn. */
  background?: ExportBackground;
}

/** `opts` as read when an export starts: a caller reusing the object for its next export reaches none in flight. */
function pngOptionsOf(opts: ExportRegionPngOptions): ExportRegionPngOptions {
  const { scale, background, onDiagnostic, strict } = opts;
  return {
    scale,
    ...(background !== undefined ? { background } : {}),
    ...(onDiagnostic !== undefined ? { onDiagnostic } : {}),
    ...(strict !== undefined ? { strict } : {}),
  };
}

/** The plan a PNG of `region` draws, read through `captureExport` from one revision of the document, its faces,
 *  kinds and pictures loaded, and what it draws without told to `report`. `opts` is read when it is called. */
export function capturePngRegion(
  scene: ExportScene, region: ExportRegionSource, opts: ExportRegionPngOptions, report?: RenderDiagnosticSink,
): Promise<PixelRenderPlan> {
  const given = pngOptionsOf(opts);
  return captureExport(scene, regionsOfOne(region), {
    warm: (doc, [r], hear) => warmRender({ render: regionRenderArgs(doc, r!, given), report: hear }),
    read: (doc, [r], hear) => {
      // What the plan written draws without, which a registration made since warming may have changed.
      const { value: plan, srcs } = imageReadsDuring(() => planPixelRender(regionRenderArgs(doc, r!, given)));
      reportCommandLosses(plan.commands, srcs, hear);
      return plan;
    },
  }, report);
}

/**
 * Draw `region` of `scene` into a PNG, `region × scale` pixels, through the
 * renderer the canvas draws with, so it shows what the canvas shows, cut to
 * the region's edges. It draws the document: a gesture or edit in flight is
 * not shown. Annotation layers are left out.
 *
 * The caller has registered whatever the scene needs painting with, as it
 * must to draw it at all: its painters (`registerNodeShape`) and its fonts.
 * Paint kinds and faces that load on demand are waited for, and the image is
 * of one revision of the document: see `captureExport`. What it draws
 * without goes to `onDiagnostic`, and a `strict` export rejects with
 * `ExportIncompleteError` rather than write it. `opts` is read when it is
 * called. Needs WebGL2, which it lets go of before the PNG is encoded. An
 * image larger than the context's drawing buffer is drawn in tiles of the one
 * plan; one larger than the browser's 2D canvas encodes rejects, naming its size.
 */
export async function exportRegionPng(scene: ExportScene, region: ExportRegionSource, opts: ExportRegionPngOptions): Promise<Blob> {
  return rasterToPng(await rasterOfRegion(scene, region, pngOptionsOf(opts)));
}

/** The pixels of {@link exportRegionPng}'s image, read back: the plan's pictures and the WebGL2 context it is drawn
 *  in are held only until then, never through the encode. */
async function rasterOfRegion(scene: ExportScene, region: ExportRegionSource, opts: ExportRegionPngOptions): Promise<RasterImage> {
  const reporter = exportReporter(opts);
  const release = holdImageBitmaps();
  try {
    const plan = await capturePngRegion(scene, region, opts, reporter.report);
    reporter.settle();
    const session = createRasterSession({ report: reporter.report });
    try {
      const raster = rasterOfPlan(session, plan);
      reporter.settle();
      return raster;
    } finally {
      session.dispose();
    }
  } finally {
    release();
  }
}

/** The `png` format's own option. */
export interface PngExportOptions extends ExportOptions {
  /** Output pixels per world unit. Default 1. */
  scale?: number;
}

/** The built-in `png` format: one region as a PNG image, through {@link exportRegionPng}. */
export const PNG_EXPORT: ExportFormat<PngExportOptions> = {
  id: 'png',
  label: 'PNG Image',
  mimeType: 'image/png',
  extension: 'png',
  multiRegion: false,
  options: ['scale'],
  export: (scene, regions, opts) => exportRegionPng(scene, typeof regions === 'function' ? (doc) => regions(doc)[0]! : regions[0]!, {
    scale: opts.scale ?? 1,
    ...(opts.background !== undefined ? { background: opts.background } : {}),
    ...(opts.onDiagnostic ? { onDiagnostic: opts.onDiagnostic } : {}),
    ...(opts.strict !== undefined ? { strict: opts.strict } : {}),
  }),
};

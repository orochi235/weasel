import {
  createRasterSession, renderSceneToPixels, scenePickIds, warmRender, type RectPose, type RenderSceneToPixelsArgs,
  type Scene,
} from '@weasel-js/core';
import { idMask } from '@weasel-js/renderer';
import { ditherPixels, maskToRgba, protectMask, protectRects, type DitherMethod } from '@weasel-js/dither';
import type { OutputGrid } from '@weasel-js/geom';
import { PAGE, protectedRect, type DitherLayer, type DitherNode, type DitherNodeData } from './ditherDemoScene';

export type Crisp = 'layer' | 'mask' | 'off';

export interface ExportSettings {
  /** One pixel per dot; the screen grid exports at one pixel per point. */
  grid: OutputGrid;
  method: DitherMethod;
  threshold: number;
  crisp: Crisp;
}

export interface ExportImage {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

type DitherScene = Scene<DitherNodeData, DitherLayer, RectPose>;
type RenderArgs = RenderSceneToPixelsArgs<DitherNodeData, DitherLayer, RectPose>;

const WHITE = [255, 255, 255, 255] as const;

/** The page at the grid's resolution, one pixel per dot. */
function pageArgs(scene: DitherScene, grid: OutputGrid): RenderArgs {
  const scale = 1 / grid.pitch;
  return {
    scene,
    sourceRect: { x: grid.origin.x, y: grid.origin.y, width: PAGE.width, height: PAGE.height },
    scale: { x: scale, y: scale },
    background: '#ffffff',
  };
}

/** The marks layer alone, at the page's resolution. */
const marksArgs = (scene: DitherScene, grid: OutputGrid): RenderArgs => ({ ...pageArgs(scene, grid), layers: ['scene:marks'] });

/** {@link marksMask} from the scene as it stands, with nothing awaited: warm `marksArgs` first. */
function readMarksMask(scene: DitherScene, grid: OutputGrid): { mask: Uint8Array; width: number; height: number } {
  const session = createRasterSession();
  let ids: ReturnType<typeof session.renderIds>;
  try {
    ids = session.renderIds(marksArgs(scene, grid));
  } finally {
    session.dispose();
  }
  const { width, height } = ids;
  const pickIds = scenePickIds(scene);
  const marks = [...scene.nodes.values()].filter((n) => n.layer === 'marks') as DitherNode[];
  const mask = idMask(ids, new Set(marks.map((n) => pickIds.pickIdOf(n.id))));
  const zones = protectMask(protectRects(marks, protectedRect, grid), width, height);
  for (let i = 0; i < mask.length; i++) mask[i] = mask[i]! | zones[i]!;
  return { mask, width, height };
}

/**
 * The dots to keep at plain threshold, one byte per dot: every dot a mark
 * paints, read from an id frame of the marks layer, and each mark's
 * `protectedRect` beyond it, which holds the quiet zone a barcode leaves blank.
 */
export async function marksMask(
  scene: DitherScene, grid: OutputGrid, signal?: AbortSignal,
): Promise<{ mask: Uint8Array; width: number; height: number }> {
  await warmRender({ render: marksArgs(scene, grid) });
  signal?.throwIfAborted();
  return readMarksMask(scene, grid);
}

/** Loads what each of `renders` draws, then rejects with `signal`'s reason if it aborted meanwhile. */
async function warmAll(renders: readonly RenderArgs[], signal: AbortSignal | undefined): Promise<void> {
  await Promise.all(renders.map((render) => warmRender({ render })));
  signal?.throwIfAborted();
}

/** The page as the export prints it: rendered at the grid's resolution,
 *  dithered on the CPU, and painted black on white. Rejects with `signal`'s
 *  reason, before any more rendering or dithering, once it aborts. Every
 *  picture it reads is rendered in one go once all are warm, so the art and
 *  the marks or mask come from the same edit. */
export async function exportPage(scene: DitherScene, s: ExportSettings, signal?: AbortSignal): Promise<ExportImage> {
  signal?.throwIfAborted();
  const base = pageArgs(scene, s.grid);
  let mask: Uint8Array;
  let width: number;
  let height: number;
  if (s.crisp === 'layer') {
    const artArgs: RenderArgs = { ...base, layers: ['scene:art'] };
    await warmAll([artArgs, marksArgs(scene, s.grid)], signal);
    const art = renderSceneToPixels(artArgs);
    const marks = renderSceneToPixels(marksArgs(scene, s.grid));
    ({ width, height } = art);
    // The art under the marks and their quiet zones is thresholded too: a Bayer cutoff past 255 would ink blank paper there.
    mask = ditherPixels(art, { method: s.method, threshold: s.threshold, protect: readMarksMask(scene, s.grid).mask });
    const crisp = ditherPixels(marks, { method: 'threshold', threshold: s.threshold });
    for (let i = 0; i < mask.length; i++) mask[i] = mask[i]! | crisp[i]!;
  } else {
    const masked = s.crisp === 'mask';
    await warmAll(masked ? [base, marksArgs(scene, s.grid)] : [base], signal);
    const page = renderSceneToPixels(base);
    const protect = masked ? readMarksMask(scene, s.grid).mask : undefined;
    ({ width, height } = page);
    mask = ditherPixels(page, { method: s.method, threshold: s.threshold, protect });
  }
  return { width, height, data: maskToRgba(mask, width, height, { blank: WHITE }) };
}

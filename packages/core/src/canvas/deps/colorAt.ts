/**
 * `useColorAtDepSource` — wires the `colorAt` dep the eyedropper samples
 * through. It answers exactly: the layers it is given are drawn again,
 * offscreen, into the device pixels around the point at the canvas's current
 * view and pixel ratio, and the middle one is read. Chrome, overlays and
 * ambient contributions the canvas paints over them never reach the answer.
 */
import { useEffect, useMemo } from 'react';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { ColorAtDep } from 'interactions/actions/depSchema';
import { DEFAULT_FLATTEN_TOLERANCE_PX, type FlattenTolerance, type ImageMinification, type ShaderProgramHandle } from '@weasel-js/renderer';
import { createLayerSampler } from '../layerSample';

/** What the dep reads at each sample: the layers and how the canvas draws them now. */
export interface ColorAtSource {
  /** The layers sampled, bottom first. */
  layers: () => readonly RenderLayer<unknown>[];
  /** The canvas's custom programs, so a node drawn with one samples as painted. */
  shaders?: readonly ShaderProgramHandle[];
  /** The canvas's image filtering and curve flatness, so a sample reads the pixels it painted. Absent, the canvas
   *  renderer's defaults, `'auto'` and `{ px: DEFAULT_FLATTEN_TOLERANCE_PX }`, which a raster session's are not. */
  imageMinification?: ImageMinification;
  flattenTolerance?: FlattenTolerance;
  view: () => View;
  /** The canvas's CSS size and its device pixels to the CSS pixel; null before it mounts. */
  dims: () => { width: number; height: number; dpr: number } | null;
  /** What the canvas hands its layers as `data`. */
  data?: () => unknown;
  /** Who paints the layers in the page's place, a render worker: it answers instead, later. Null while the page does. */
  painter?: () => { colorAt: (point: { x: number; y: number }) => Promise<string | null> } | null;
}

export function useColorAtDepSource(source: ColorAtSource): void {
  const { shaders, imageMinification = 'auto', flattenTolerance } = source;
  // By value: a `{ px }` written inline is a new object each render.
  const world = typeof flattenTolerance === 'number' ? flattenTolerance : undefined;
  const px = typeof flattenTolerance === 'object' ? flattenTolerance.px : world === undefined ? DEFAULT_FLATTEN_TOLERANCE_PX : undefined;
  const sampler = useMemo(() => createLayerSampler({
    imageMinification,
    ...(shaders ? { shaders } : {}),
    flattenTolerance: world ?? { px: px! },
  }), [shaders, imageMinification, px, world]);
  useEffect(() => () => sampler.dispose(), [sampler]);
  const latest = useLatest(source);
  useDepSource('colorAt', (): ColorAtDep => (point) => {
    const s = latest.current;
    const painter = s.painter?.();
    if (painter) return painter.colorAt(point);
    const dims = s.dims();
    if (!dims) return null;
    return sampler.sample({ layers: s.layers(), data: s.data?.(), view: s.view(), dims, point });
  });
}

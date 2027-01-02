/**
 * `useColorAtDepSource` — wires the `colorAt` dep the eyedropper samples
 * through. It answers exactly: the layers it is given are drawn again,
 * offscreen, into the device pixels around the point at the canvas's current
 * view and pixel ratio, and the middle one is read. Chrome, overlays and
 * ambient contributions the canvas paints over them never reach the answer.
 */
import { useInsertionEffect, useMemo, useRef } from 'react';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { ColorAtDep } from 'interactions/actions/depTypes/depSchema';
import { DEFAULT_FLATTEN_TOLERANCE_PX, type FlattenTolerance, type ImageMinification, type ShaderProgramHandle } from '@weasel-js/renderer';
import { createLayerSampler, type LayerSampleArgs, type LayerSampler } from '../pixelReads/layerSample';

/** What the dep reads at each sample: the layers and how the canvas draws them now. */
export interface ColorAtSource {
  /** The layers sampled, bottom first. */
  layers: () => readonly RenderLayer<unknown>[];
  layerGroups?: LayerSampleArgs['layerGroups'];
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

function sampleColor(source: ColorAtSource, sampler: LayerSampler, point: Parameters<ColorAtDep>[0]) {
  const painter = source.painter?.();
  if (painter) return painter.colorAt(point);
  const dims = source.dims();
  if (!dims) return null;
  return sampler.sample({ layers: source.layers(), data: source.data?.(), view: source.view(), dims, point, layerGroups: source.layerGroups });
}

export function useColorAt(source: ColorAtSource): ColorAtDep {
  const { shaders, imageMinification = 'auto', flattenTolerance } = source;
  // By value: a `{ px }` written inline is a new object each render.
  const world = typeof flattenTolerance === 'number' ? flattenTolerance : undefined;
  const px = typeof flattenTolerance === 'object' ? flattenTolerance.px : world === undefined ? DEFAULT_FLATTEN_TOLERANCE_PX : undefined;
  const sampler = useMemo(() => createLayerSampler({
    imageMinification,
    ...(shaders ? { shaders } : {}),
    flattenTolerance: world ?? { px: px! },
  }), [shaders, imageMinification, px, world]);
  const active = useRef<LayerSampler | null>(null);
  useInsertionEffect(() => {
    active.current = sampler;
    return () => {
      active.current = null;
      sampler.dispose();
    };
  }, [sampler]);
  const latest = useLatest(source);
  return useMemo<ColorAtDep>(() => (point) => {
    const current = active.current;
    return current === null ? null : sampleColor(latest.current, current, point);
  }, [latest]);
}

export function useColorAtDepSource(source: ColorAtSource): void {
  const colorAt = useColorAt(source);
  useDepSource('colorAt', () => colorAt);
}

export function colorSamplingSettings({
  shaders, imageMinification, flattenTolerance,
}: { [K in 'shaders' | 'imageMinification' | 'flattenTolerance']?: ColorAtSource[K] }) {
  return {
    ...(shaders ? { shaders } : {}),
    ...(imageMinification !== undefined ? { imageMinification } : {}),
    ...(flattenTolerance !== undefined ? { flattenTolerance } : {}),
  };
}

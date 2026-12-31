import type { Rect } from '@weasel-js/geom';
import type { RefObject } from 'react';
import { layoutSize } from '../../canvas/hostBox';
import { type CanvasLayerDescriptor, paintLayer } from '../../canvas/useLayerScheduler';
import { resolveFrame, type WorldFrame, type WorldSpec } from '../../canvas/worldSpec';
import type { ViewTransform2D } from '../../instrument/types';
import type { TrialInfo } from '../../state/types';
import { as2DView, DEFAULT_VIEW } from '../../state/view';
import { context2d } from '../export/capture';
import type {
  AnnotationsCapability,
  AnnotationTarget,
  CanvasAnnotationTarget,
  CaptureSource,
} from '../types';

/** A trial's canvas as its `canvas` targets read it. */
export interface TargetCanvas {
  /** The element its layers fill. */
  ref: RefObject<HTMLElement | null>;
  worldSpec?: WorldSpec;
  /** The layers as the trial draws them now, bottom first. */
  layers: () => readonly CanvasLayerDescriptor[];
}

/** `view`, a camera over the instrument's world, as one over the content box `bounds` marks out in it, whose origin is
 *  its top-left corner on screen and whose y runs down. */
export function contentView(
  view: ViewTransform2D,
  bounds: Rect,
  { originPx, yDir }: WorldFrame,
): ViewTransform2D {
  const top = yDir === 1 ? bounds.y : -(bounds.y + bounds.height);
  return {
    zoom: view.zoom,
    pan: {
      x: originPx.x + view.pan.x + view.zoom * bounds.x,
      y: originPx.y + view.pan.y + view.zoom * top,
    },
  };
}

/** The shown layers over `bounds` alone, at zoom 1, `scale` pixels to the world unit. */
function pictureOf(
  layers: readonly CanvasLayerDescriptor[],
  { bounds, yDir }: { bounds: Rect; yDir: 1 | -1 },
  ground: string | undefined,
  scale: number,
): CaptureSource {
  const px = (side: number): number => Math.max(1, Math.round(side * scale));
  const out = context2d(px(bounds.width), px(bounds.height));
  const { canvas } = out;
  if (ground !== undefined) {
    out.fillStyle = ground;
    out.fillRect(0, 0, canvas.width, canvas.height);
  }
  // Each layer has a canvas to itself in the trial, so one that erases or blends reaches only its own ink.
  const sheet = context2d(canvas.width, canvas.height);
  const corner = contentView(DEFAULT_VIEW, bounds, { originPx: { x: 0, y: 0 }, yDir }).pan;
  const frame: WorldFrame = { originPx: { x: -corner.x || 0, y: -corner.y || 0 }, yDir };
  const size = { width: bounds.width, height: bounds.height, dpr: scale };
  for (const layer of layers) {
    if (!layer.visible) continue;
    sheet.clearRect(0, 0, canvas.width, canvas.height);
    paintLayer(sheet, layer, DEFAULT_VIEW, frame, size);
    out.drawImage(sheet.canvas, 0, 0);
  }
  return { kind: 'canvas', canvas };
}

function canvasTarget(
  { canvas: bounds, ground, ...target }: CanvasAnnotationTarget,
  trial: TrialInfo,
  canvas: TargetCanvas | null | undefined,
): AnnotationTarget {
  if (!canvas)
    throw new Error(
      `[labkit] annotation target '${target.id}' is its instrument's canvas, and the instrument declares no \`canvas\``,
    );
  const frame = resolveFrame(
    canvas.worldSpec,
    layoutSize(canvas.ref.current) ?? { width: 0, height: 0 },
  );
  return {
    base: (scale = 2) => pictureOf(canvas.layers(), { bounds, yDir: frame.yDir }, ground, scale),
    ...target,
    ref: canvas.ref,
    content: { width: bounds.width, height: bounds.height },
    view: contentView(as2DView(trial.view) ?? DEFAULT_VIEW, bounds, frame),
  };
}

/** What `capability.targets` declares for `trial`, its `canvas` targets filled in from `canvas`, the trial's own. */
export function declaredTargets(
  capability: AnnotationsCapability,
  state: unknown,
  config: unknown,
  trial: TrialInfo,
  canvas: TargetCanvas | null | undefined,
): readonly AnnotationTarget[] {
  return capability
    .targets(state, config, trial)
    .map((t) => ('canvas' in t ? canvasTarget(t, trial, canvas) : t));
}

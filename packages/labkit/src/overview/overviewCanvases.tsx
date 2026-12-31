import { FALLBACK_ACCENT, useDeviceProfile } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { crosshairRects } from '@weasel-js/minimap';
import { watchResize } from '@weasel-js/react';
import { usePointerPosition } from '@weasel-js/routing/react';
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { type CameraContextValue, pointerElsewhere } from '../canvas/CameraInput';
import { CanvasStackContext } from '../canvas/CanvasStackContext';
import { fromCameraView } from '../canvas/cameraView';
import { type CanvasLayerDescriptor, isLabkitLayer, paintLayer } from '../canvas/useLayerScheduler';
import { type ThemeColorSpec, useThemeColors } from '../canvas/useThemeColors';
import type { ViewportSize, WorldFrame } from '../canvas/worldSpec';

/** Sizes `canvas`'s backing store to `size` at `dpr` device pixels per CSS pixel, and returns its 2D context. */
function sized(
  canvas: HTMLCanvasElement | null,
  size: ViewportSize,
  dpr: number,
): CanvasRenderingContext2D | null {
  const ctx = canvas?.getContext('2d') ?? null;
  if (!canvas || !ctx) return null;
  const w = Math.round(size.width * dpr);
  const h = Math.round(size.height * dpr);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return ctx;
}

/** `sized`, then cleared and scaled to CSS pixels: the chrome's canvas, ready to draw on. */
function prepare(
  canvas: HTMLCanvasElement | null,
  size: ViewportSize,
  dpr: number,
): CanvasRenderingContext2D | null {
  const ctx = sized(canvas, size, dpr);
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size.width, size.height);
  return ctx;
}

/** The layers an overview redraws: the visible ones, less those labkit added itself. */
const shownLayers = (layers: readonly CanvasLayerDescriptor[] | undefined) =>
  layers?.filter((l) => l.visible && !isLabkitLayer(l)) ?? [];

/** A canvas instrument's layers, each on a canvas of its own as the stack draws them, so one clearing its own
 *  paint leaves those under it; redrawn through the fit camera, and a `timed` one again on each of the stack's
 *  ticks. */
export function LayersCanvas({
  fit,
  size,
  frame,
}: {
  fit: View;
  size: ViewportSize;
  frame: WorldFrame;
}) {
  const stack = useContext(CanvasStackContext);
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const layers = stack?.surface?.layers;
  const ticks = stack?.surface?.ticks;
  const { dpr } = useDeviceProfile();
  const draw = useCallback(
    (timedOnly: boolean) => {
      const local: WorldFrame = { originPx: { x: 0, y: 0 }, yDir: frame.yDir };
      const view = fromCameraView(fit, local);
      for (const layer of shownLayers(layers)) {
        if (timedOnly && !layer.timed) continue;
        const ctx = sized(canvases.current.get(layer.id) ?? null, size, dpr);
        // The stack's own paint: a cleared canvas, an empty path, and a layer that throws costs the rest nothing.
        if (ctx) paintLayer(ctx, layer, view, local, { ...size, dpr });
      }
    },
    [layers, fit, size, frame.yDir, dpr],
  );
  useLayoutEffect(() => draw(false), [draw]);
  const timed = layers?.some((l) => l.visible && l.timed) ?? false;
  useEffect(() => (ticks && timed ? ticks(() => draw(true)) : undefined), [ticks, timed, draw]);
  return (
    <>
      {shownLayers(layers).map((layer) => (
        <canvas
          key={layer.id}
          ref={(el) => {
            if (el) canvases.current.set(layer.id, el);
            else canvases.current.delete(layer.id);
          }}
          className="lk-overview__canvas"
        />
      ))}
    </>
  );
}

const CHROME_COLORS: ThemeColorSpec<'frame' | 'crosshair'> = {
  frame: ['--wzl-fg', '#ffffff'],
  crosshair: ['--wzl-accent', FALLBACK_ACCENT],
};

/** The visible-rect indicator and the linked crosshair. */
export function ChromeCanvas({
  fit,
  size,
  camera,
  viewId,
}: {
  fit: View;
  size: ViewportSize;
  camera: CameraContextValue;
  /** The overview's own view id: the pointer over it draws no crosshair. */
  viewId: string;
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const colors = useThemeColors(canvas, CHROME_COLORS);
  const pointer = usePointerPosition();
  const { dpr } = useDeviceProfile();
  // The camera's host resizing changes the visible rect with nothing else rendering this.
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const hostEl = camera.element();
  useEffect(() => watchResize(hostEl, redraw), [hostEl]);
  // A pan or zoom need not render this either: the camera's context keeps its identity across one.
  const { view } = camera;
  useEffect(() => view.subscribe?.(redraw), [view]);
  // No dependency list: what renders this (the pointer, the camera's view or host, the theme, the density) each
  // changes the chrome.
  useLayoutEffect(() => {
    const ctx = prepare(canvas, size, dpr);
    if (!ctx || !colors) return;
    // Read at commit, not render: a camera publishes a new view in its commit, after this renders.
    const root = camera.view.get();
    const host = camera.view.hostSize?.() ?? null;
    const s = fit.scale.x;
    const px = (x: number, y: number) => ({ x: (x - fit.x) * s, y: (y - fit.y) * s });
    if (host) {
      const a = px(root.x, root.y);
      ctx.strokeStyle = colors.frame;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.strokeRect(
        a.x + 0.5,
        a.y + 0.5,
        (host.width / root.scale.x) * s,
        (host.height / root.scale.y) * s,
      );
      ctx.setLineDash([]);
    }
    // Frame-local already, the space `fit` works in.
    const local = pointerElsewhere(pointer, viewId, camera.frame);
    if (local) {
      const at = px(local.x, local.y);
      const { halo, bars } = crosshairRects(at.x, at.y, { x: 1, y: 1 });
      ctx.fillStyle = 'rgb(0 0 0 / 60%)';
      for (const r of halo) ctx.fillRect(r.x, r.y, r.width, r.height);
      ctx.fillStyle = colors.crosshair;
      for (const r of bars) ctx.fillRect(r.x, r.y, r.width, r.height);
    }
  });
  return <canvas ref={setCanvas} className="lk-overview__canvas lk-overview__chrome" />;
}

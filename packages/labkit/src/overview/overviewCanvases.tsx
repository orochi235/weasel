import { FALLBACK_ACCENT, useDeviceProfile, usePointerPosition, type View } from '@weasel-js/core';
import { crosshairRects } from '@weasel-js/minimap';
import { watchResize } from '@weasel-js/react';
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
import { type ThemeColorSpec, useThemeColors } from '../canvas/useThemeColors';
import type { ViewportSize, WorldFrame } from '../canvas/worldSpec';

/** A canvas's 2D context sized to `size` at `dpr` device pixels per CSS pixel. */
function prepare(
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
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size.width, size.height);
  return ctx;
}

/** A canvas instrument's layers, redrawn through the fit camera, and again on each of the stack's ticks while
 *  one of them is `timed`. */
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
  const ref = useRef<HTMLCanvasElement | null>(null);
  const layers = stack?.surface?.layers;
  const ticks = stack?.surface?.ticks;
  const { dpr } = useDeviceProfile();
  const draw = useCallback(() => {
    const ctx = prepare(ref.current, size, dpr);
    if (!ctx || !layers) return;
    const local: WorldFrame = { originPx: { x: 0, y: 0 }, yDir: frame.yDir };
    const view = fromCameraView(fit, local);
    for (const layer of layers) {
      if (!layer.visible || layer.id.startsWith('__lk_')) continue;
      ctx.save();
      layer.render(ctx, view, local);
      ctx.restore();
    }
  }, [layers, fit, size, frame.yDir, dpr]);
  useLayoutEffect(draw, [draw]);
  const timed = layers?.some((l) => l.visible && l.timed) ?? false;
  useEffect(() => (ticks && timed ? ticks(draw) : undefined), [ticks, timed, draw]);
  return <canvas ref={ref} className="lk-overview__canvas" />;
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
  // No dependency list: this renders only when the pointer, the trial's
  // camera, the theme or the density changed, and each one changes the chrome.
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

import { FALLBACK_ACCENT, useDeviceProfile } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type ThemeColorSpec, useThemeColors } from '../../canvas/useThemeColors';
import type { LensCapture, LensSource, LensSourceRequest } from '../sources/lensSource';
import { drawPixelGrid, readBitmap, softEdgeMask } from './pixelGrid';
import { useCaptureDelay } from './useCaptureDelay';

const GRID_COLORS: ThemeColorSpec<'line' | 'tint'> = {
  line: ['--wzl-fg', '#ffffff'],
  tint: ['--wzl-accent', FALLBACK_ACCENT],
};

/** What the grid keeps of a capture: never its bitmap, which is the source's and good only until its next capture. */
interface Read {
  at: LensCapture['at'];
  /** The capture's own pixels per host px on each axis, whatever the request asked: a canvas stretched unevenly
   *  has pixels that are not square. */
  dpr: { x: number; y: number };
  mask: Uint8Array | null;
  /** The capture's size in its own pixels. */
  columns: number;
  rows: number;
  /** The request it answered, by the fields the draw lays its lines out with. */
  asked: Pick<LensSourceRequest<unknown>, 'factor' | 'size' | 'dpr'>;
}

const answers = (read: Read, factor: number, w: number, h: number, dpr: number): boolean =>
  read.asked.factor === factor &&
  read.asked.size.width === w &&
  read.asked.size.height === h &&
  read.asked.dpr === dpr;

/** A capture's pixels per host px on each axis, from its bitmap over its box; its `dpr` where the box has no extent. */
const densityOf = (got: LensCapture): { x: number; y: number } => ({
  x: got.box.width > 0 ? got.bitmap.width / got.box.width : got.dpr,
  y: got.box.height > 0 ? got.bitmap.height / got.box.height : got.dpr,
});

const maskOf = createPart((bitmap: ImageBitmap): Uint8Array | null => {
  const img = readBitmap(bitmap);
  return img ? softEdgeMask(img) : null;
});

/**
 * The Pixel grid over one cell of a Pixels lens: a line on every boundary
 * between the capture's pixels, and a tint on each pixel that blends its
 * neighbors. It asks the source for the same capture the cell shows, so it
 * lines up with it.
 */
export function GridCanvas<C>({
  source,
  request,
}: {
  source: LensSource<C>;
  request: LensSourceRequest<C>;
}) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [mounted, setMounted] = useState<HTMLCanvasElement | null>(null);
  const colors = useThemeColors(mounted, GRID_COLORS);
  const attach = useCallback((el: HTMLCanvasElement | null) => {
    canvas.current = el;
    setMounted(el);
  }, []);
  const [read, setRead] = useState<Read | null>(null);
  const [tick, setTick] = useState(0);
  const latest = useLatest(request);
  const captureDelay = useCaptureDelay();
  const { reticle, factor, size, conditions, dpr } = request;
  const { width: w, height: h } = size;
  // The screen's density, which the buffer is sized for; `dpr` is the capture's.
  const { dpr: sd } = useDeviceProfile();
  useEffect(() => source.subscribe(() => setTick((n) => n + 1)), [source]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the request's fields and `tick` are the signal to capture again; the capture reads `latest`
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      const asked = latest.current;
      if (!source.capture) return;
      const capture = source.capture.bind(source);
      void (async () => capture(asked))().then(
        (got) => {
          if (!live) return;
          if ('reason' in got) {
            setRead(null);
            return;
          }
          setRead({
            at: got.at,
            dpr: densityOf(got),
            mask: maskOf(got.bitmap),
            columns: got.bitmap.width,
            rows: got.bitmap.height,
            asked,
          });
        },
        () => {
          if (live) setRead(null);
        },
      );
    }, captureDelay());
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [source, reticle.x, reticle.y, factor, w, h, conditions, dpr, tick, latest, captureDelay]);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !colors) return;
    const width = Math.max(1, Math.round(w * sd));
    const height = Math.max(1, Math.round(h * sd));
    if (el.width !== width) el.width = width;
    if (el.height !== height) el.height = height;
    ctx.setTransform(sd, 0, 0, sd, 0, 0);
    if (!read || !answers(read, factor, w, h, dpr)) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    const view = {
      factor,
      dpr: read.dpr,
      columns: read.columns,
      rows: read.rows,
      size: { width: w, height: h },
    };
    // Where the lens puts the capture's first pixel, rounded to a device pixel as it is.
    const origin = {
      x: Math.round(width / 2 - read.at.x * factor * sd) / sd,
      y: Math.round(height / 2 - read.at.y * factor * sd) / sd,
    };
    drawPixelGrid(ctx, { ...view, origin }, read.mask, colors);
  }, [colors, read, factor, sd, w, h, dpr]);
  return <canvas ref={attach} className="lk-lens-grid" />;
}

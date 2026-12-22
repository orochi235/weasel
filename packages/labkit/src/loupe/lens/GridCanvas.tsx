import { FALLBACK_ACCENT, useDeviceProfile } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { type ThemeColorSpec, useThemeColors } from '../../canvas/useThemeColors';
import type { LensCapture, LensSource, LensSourceRequest } from '../sources/lensSource';
import { LensCellsContext } from './lensCells';
import { drawPixelGrid, gridFits, readBitmap, softEdgeMask } from './pixelGrid';
import { useCaptureDelay } from './useCaptureDelay';

const GRID_COLORS: ThemeColorSpec<'line' | 'tint'> = {
  line: ['--wzl-fg', '#ffffff'],
  tint: ['--wzl-accent', FALLBACK_ACCENT],
};

/** What the grid keeps of a capture: never its bitmap, which is the source's and good only until its next capture. */
interface Read<C> {
  at: LensCapture['at'];
  /** The capture's own pixels per host px on each axis, whatever the request asked: a canvas stretched unevenly
   *  has pixels that are not square. */
  dpr: { x: number; y: number };
  mask: Uint8Array | null;
  /** The capture's size in its own pixels. */
  columns: number;
  rows: number;
  /** The request it answered, by the fields the draw lays its lines out with. */
  asked: LensSourceRequest<C>;
  source: LensSource<C>;
  tick: number;
}

const answers = <C,>(
  read: Read<C>,
  source: LensSource<C>,
  request: LensSourceRequest<C>,
  tick: number,
): boolean =>
  read.source === source &&
  read.tick === tick &&
  read.asked.lensId === request.lensId &&
  read.asked.reticle.x === request.reticle.x &&
  read.asked.reticle.y === request.reticle.y &&
  read.asked.conditions === request.conditions &&
  read.asked.factor === request.factor &&
  read.asked.size.width === request.size.width &&
  read.asked.size.height === request.size.height &&
  read.asked.dpr === request.dpr;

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
  const cells = useContext(LensCellsContext);
  const [id] = useState(() => Symbol());
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [mounted, setMounted] = useState<HTMLCanvasElement | null>(null);
  const colors = useThemeColors(mounted, GRID_COLORS);
  const attach = useCallback((el: HTMLCanvasElement | null) => {
    canvas.current = el;
    setMounted(el);
  }, []);
  const [read, setRead] = useState<Read<C> | null>(null);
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
            source,
            tick,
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
  const current =
    read && answers(read, source, request, tick) && gridFits(source.kind, factor, read.dpr)
      ? read
      : null;
  const fits = current !== null;
  useEffect(() => {
    cells?.grid(id, fits);
    return () => cells?.grid(id, false);
  }, [cells, id, fits]);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !colors) return;
    const width = Math.max(1, Math.round(w * sd));
    const height = Math.max(1, Math.round(h * sd));
    if (el.width !== width) el.width = width;
    if (el.height !== height) el.height = height;
    ctx.setTransform(sd, 0, 0, sd, 0, 0);
    if (!current) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    const view = {
      factor,
      dpr: current.dpr,
      columns: current.columns,
      rows: current.rows,
      size: { width: w, height: h },
    };
    // Where the lens puts the capture's first pixel, rounded to a device pixel as it is.
    const origin = {
      x: Math.round(width / 2 - current.at.x * factor * sd) / sd,
      y: Math.round(height / 2 - current.at.y * factor * sd) / sd,
    };
    drawPixelGrid(ctx, { ...view, origin }, current.mask, colors);
  }, [colors, current, factor, sd, w, h]);
  return <canvas ref={attach} className="lk-lens-grid" />;
}

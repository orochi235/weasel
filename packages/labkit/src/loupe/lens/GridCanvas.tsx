import { FALLBACK_ACCENT, useDeviceProfile } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type ThemeColorSpec, useThemeColors } from '../../canvas/useThemeColors';
import { captureOrigin } from '../sources/captureRect';
import { clearCell } from '../sources/frameCell';
import { axesOf, mirrorTransform } from '../sources/lensAim';
import type { LensCapture, LensSource, LensSourceRequest } from '../sources/lensSource';
import { type GridStatus, LensCellsContext } from './lensCells';
import { drawPixelGrid, gridFits, readBitmap, softEdgeMask } from './pixelGrid';
import { useCaptures } from './useCaptures';

const GRID_COLORS: ThemeColorSpec<'line' | 'tint'> = {
  line: ['--wzl-fg', '#ffffff'],
  tint: ['--wzl-accent', FALLBACK_ACCENT],
};

/** The request a capture answered, and the source that answered it. */
interface Answered<C> {
  asked: LensSourceRequest<C>;
  source: LensSource<C>;
}

/** What the grid keeps of a capture: never its bitmap, which is the source's and good only until its next capture. */
interface Read<C> extends Answered<C> {
  at: LensCapture['at'];
  /** The capture's own pixels per host px on each axis, whatever the request asked: a canvas stretched unevenly
   *  has pixels that are not square. */
  dpr: { x: number; y: number };
  /** CSS px each host px is shown at, on each axis. */
  drawn: { x: number; y: number };
  mirrored: { x: boolean; y: boolean } | undefined;
  mask: Uint8Array | null;
  /** The capture's size in its own pixels. */
  columns: number;
  rows: number;
}

/** Why a capture gave the grid nothing to draw. */
interface Refusal<C> extends Answered<C> {
  reason: string;
}

const FITS: GridStatus = { state: 'fits' };
const COARSE: GridStatus = { state: 'coarse' };
const PENDING: GridStatus = { state: 'pending' };

const answers = <C,>(
  read: Answered<C>,
  source: LensSource<C>,
  request: LensSourceRequest<C>,
): boolean =>
  read.source === source &&
  read.asked.lensId === request.lensId &&
  read.asked.reticle.x === request.reticle.x &&
  read.asked.reticle.y === request.reticle.y &&
  read.asked.conditions === request.conditions &&
  read.asked.factor === request.factor &&
  read.asked.size.width === request.size.width &&
  read.asked.size.height === request.size.height &&
  read.asked.slotScale.x === request.slotScale.x &&
  read.asked.slotScale.y === request.slotScale.y &&
  read.asked.dpr === request.dpr;

/** A capture's pixels per host px on each axis, from its bitmap over its box; its `dpr` where the box has no extent. */
const densityOf = (got: LensCapture): { x: number; y: number } => ({
  x: got.box.width > 0 ? got.bitmap.width / got.box.width : got.dpr,
  y: got.box.height > 0 ? got.bitmap.height / got.box.height : got.dpr,
});

/** Which of `bitmap`'s pixels to tint; null where the browser will not hand its pixels over, as for a canvas that has
 *  drawn a cross-origin image. */
const maskOf = createPart((bitmap: ImageBitmap): Uint8Array | null => {
  try {
    const img = readBitmap(bitmap);
    return img ? softEdgeMask(img) : null;
  } catch {
    return null;
  }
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
  const [read, setRead] = useState<Read<C> | Refusal<C> | null>(null);
  const latest = useLatest(request);
  const { reticle, factor, size, slotScale, conditions, dpr } = request;
  const { width: w, height: h } = size;
  // The screen's density, which the buffer is sized for; `dpr` is the capture's.
  const { dpr: sd } = useDeviceProfile();
  const subscribe = useCallback((fn: () => void) => source.subscribe(fn), [source]);
  useCaptures(
    {
      enabled: source.capture !== undefined,
      subscribe,
      capture: async (live) => {
        const asked = latest.current;
        const got = await source.capture?.(asked);
        if (!live() || !got) return;
        if ('reason' in got) {
          setRead({ reason: got.reason, asked, source });
          return;
        }
        setRead({
          at: got.at,
          dpr: densityOf(got),
          drawn: axesOf(got.drawn ?? asked.factor),
          mirrored: got.mirrored,
          mask: maskOf(got.bitmap),
          columns: got.bitmap.width,
          rows: got.bitmap.height,
          asked,
          source,
        });
      },
      failed: (reason) => setRead({ reason, asked: latest.current, source }),
    },
    [source, reticle.x, reticle.y, factor, w, h, slotScale.x, slotScale.y, conditions, dpr],
  );
  const answer = read && answers(read, source, request) ? read : null;
  const reason = answer && 'reason' in answer ? answer.reason : null;
  const landed = answer && !('reason' in answer) ? answer : null;
  const current = landed && gridFits(source.kind, landed.drawn, landed.dpr) ? landed : null;
  const status = useMemo((): GridStatus => {
    if (reason !== null) return { state: 'failed', reason };
    if (current) return FITS;
    return landed ? COARSE : PENDING;
  }, [reason, current, landed]);
  useEffect(() => cells?.grid(id, status), [cells, id, status]);
  useEffect(() => () => cells?.grid(id, undefined), [cells, id]);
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
      clearCell(ctx);
      return;
    }
    const { drawn, mirrored } = current;
    el.style.transform = mirrored ? mirrorTransform(mirrored) : '';
    const view = {
      factor: drawn,
      dpr: current.dpr,
      columns: current.columns,
      rows: current.rows,
      size: { width: w, height: h },
    };
    const origin = {
      x: captureOrigin(w, current.at.x, drawn.x, sd),
      y: captureOrigin(h, current.at.y, drawn.y, sd),
    };
    drawPixelGrid(ctx, { ...view, origin }, current.mask, colors);
  }, [colors, current, sd, w, h]);
  return <canvas ref={attach} className="lk-lens-grid" />;
}

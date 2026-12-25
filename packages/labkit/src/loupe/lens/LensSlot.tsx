import { useDeviceProfile } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import {
  type CSSProperties,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  captureStatus,
  LENS_SOURCE_KINDS,
  type LensCapture,
  type LensResolution,
  type LensSampler,
  type LensSlotProps,
  type LensSource,
  type LensSourceHandle,
  type LensSourceRequest,
  type LensSources,
  requestsOf,
  resolveSource,
  shownSource,
  sourceStatus,
  unavailableText,
} from '../sources/lensSource';
import { type LensSide, lensSides, splitRects } from './compare';
import { paintDifference } from './difference';
import { GridCanvas } from './GridCanvas';
import { LensReason } from './LensNotes';
import { joinLabels, LensCellsContext } from './lensCells';
import type { LensSettings, LensSourceKind } from './lensTypes';
import { messageOf, useCaptures } from './useCaptures';

/** Which source a lens shows, re-resolved whenever any source's availability changes. `at` names the lens, so a source
 *  routing by region answers for what lies under its reticle. */
export function useLensResolution<C>(
  wanted: LensSourceKind,
  sources: LensSources<C>,
  at?: LensSampler,
): LensResolution<C> {
  const subscribe = useCallback(
    (listener: () => void) => {
      const offs = LENS_SOURCE_KINDS.map((k) => sources[k]?.subscribe(listener));
      return () => {
        for (const off of offs) off?.();
      };
    },
    [sources],
  );
  // The snapshot only drives a re-render when availability changes; the
  // resolution is read fresh from the sources themselves.
  const statuses = () =>
    LENS_SOURCE_KINDS.map((k) => String(sourceStatus(sources[k], at))).join('|');
  useSyncExternalStore(subscribe, statuses, statuses);
  return resolveSource(wanted, sources, at);
}

/** What a lens shows (`shownSource`), re-resolved whenever any source's availability changes. `at` names the lens, as
 *  {@link useLensResolution} takes it. */
export function useShownSource<C>(
  settings: LensSettings<C>,
  sources: LensSources<C>,
  at?: LensSampler,
): LensResolution<C> {
  useLensResolution(settings.source, sources, at);
  return shownSource(settings, sources, at);
}

export function requestsForSide<C>(requests: readonly LensSourceRequest<C>[], side: LensSide) {
  return side === 'base' ? requests.map((request) => ({ ...request, conditions: null })) : requests;
}

/** What Difference's canvas shows: its two sides are one image, so a label they share is said once. */
export function differenceLabel<C>(source: LensSource<C>, request: LensSourceRequest<C>): string {
  const sides = [{ ...request, conditions: null }, request].map((r) => source.label(r));
  return joinLabels([...new Set(sides)]);
}

/** Has the chrome name a cell, `place` cells in from the first, by what `label` answers: now, after each render that
 *  gives another `label`, and whenever `source` publishes. */
function useCellLabel<C>(
  source: LensSource<C> | null | undefined,
  place: number,
  label: () => string | undefined,
): void {
  const cells = useContext(LensCellsContext);
  const [id] = useState(() => Symbol());
  const latest = useLatest(label);
  useEffect(() => {
    if (!cells || !source) return;
    return source.subscribe(() => cells.label(id, place, latest.current()));
  }, [cells, source, id, place, latest]);
  // After every render: the label is a string, so one that has not changed tells the chrome nothing.
  useEffect(() => cells?.label(id, place, source ? latest.current() : undefined));
  useEffect(() => () => cells?.label(id, 0, undefined), [cells, id]);
}

function LensCell<C>({
  source,
  request,
  place,
  grid,
}: {
  source: LensSource<C>;
  request: LensSourceRequest<C>;
  /** How many cells lie before it in the lens. */
  place: number;
  grid: boolean;
}) {
  const el = useRef<HTMLDivElement | null>(null);
  const handle = useRef<LensSourceHandle<C> | null>(null);
  const latest = useLatest(request);
  /** The request the handle was attached with, which an update in the same commit would only send again. */
  const attached = useRef<LensSourceRequest<C> | null>(null);
  useEffect(() => {
    if (!el.current) return;
    attached.current = latest.current;
    handle.current = source.attach(el.current, latest.current);
    return () => {
      handle.current?.detach();
      handle.current = null;
    };
  }, [source, latest]);
  const { reticle, factor, size, slotScale, conditions, dpr } = request;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `request` is a new object every render, so its fields are the signal; the effect reads `latest`
  useEffect(() => {
    if (latest.current === attached.current) return;
    attached.current = latest.current;
    handle.current?.update(latest.current);
  }, [
    reticle.x,
    reticle.y,
    factor,
    size.width,
    size.height,
    slotScale.x,
    slotScale.y,
    conditions,
    dpr,
    latest,
    source,
  ]);
  // Below the effects that attach and update: a routed source names what the cell was last handed.
  useCellLabel(source, place, () => source.label(request));
  return (
    <div ref={el} className="lk-lens-cell" data-dpr={request.dpr}>
      {grid ? <GridCanvas source={source} request={request} /> : null}
    </div>
  );
}

/** The seam's offset in the interior, as a custom property the stylesheet clips each side by. */
function seamStyle(x: number): CSSProperties {
  return { ['--lk-lens-seam' as string]: `${x}px` } as CSSProperties;
}

const UNDRAWN = 'Difference unavailable: no 2D canvas to compare the captures on';

type OwnedCapture = LensCapture | { reason: string };

/**
 * What `take` captures, its bitmap copied the moment it lands: the source's own is good only until that
 * side's next capture. A synchronous throw from `take` becomes this side's rejection.
 */
async function ownCapture(take: () => Promise<OwnedCapture>): Promise<OwnedCapture> {
  const got = await take();
  return 'reason' in got ? got : { ...got, bitmap: await createImageBitmap(got.bitmap) };
}

/**
 * The Difference view: a Pixels capture of the story as it is and one under
 * the comparison, whatever the lens's own source, with the pixels that differ
 * lit. A DOM render has no pixels, so without a Pixels source it says why.
 */
function LensDifference<C>(props: LensSlotProps<C>) {
  const { lens, settings, sources, reticle, size, slotScale } = props;
  const pixels = sources.pixels;
  const subscribe = useCallback((fn: () => void) => pixels?.subscribe(fn) ?? (() => {}), [pixels]);
  const at = { lensId: lens.lensId, reticle };
  const status = useSyncExternalStore(
    subscribe,
    () => captureStatus(pixels, at),
    () => captureStatus(pixels, at),
  );
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [said, say] = useState<string | null>(null);
  // A message answers the source as it was: once its availability moves, the next capture speaks for it.
  const [saidFor, setSaidFor] = useState(status);
  if (saidFor !== status) {
    setSaidFor(status);
    say(null);
  }
  const latest = useLatest({ reticle, size, slotScale });
  const dpr = settings.dprs[0] ?? 1;
  // The screen's, which the diff is drawn at; `dpr` is the captures'.
  const { dpr: density } = useDeviceProfile();
  const { compare, factor } = settings;
  const { lensId } = lens;
  const run = async (live: () => boolean) => {
    const el = canvas.current;
    if (!pixels?.capture || !el) return;
    const { reticle: at, size: box, slotScale: scale } = latest.current;
    const base: LensSourceRequest<C> = {
      lensId,
      reticle: at,
      factor,
      size: box,
      slotScale: scale,
      conditions: null,
      dpr,
      // No cell is attached here, so a routed source learns the reticle's document from the request.
      doc: el.ownerDocument,
    };
    const capture = pixels.capture.bind(pixels);
    const got = await Promise.allSettled([
      ownCapture(() => capture(base)),
      ownCapture(() => capture({ ...base, conditions: compare })),
    ]);
    try {
      if (!live()) return;
      const failed = got.find((r) => r.status === 'rejected');
      if (failed) {
        say(messageOf(failed.reason));
        return;
      }
      const [a, b] = got.map((r) => (r as PromiseFulfilledResult<OwnedCapture>).value) as [
        OwnedCapture,
        OwnedCapture,
      ];
      const missing = 'reason' in a ? a : 'reason' in b ? b : null;
      if (missing) {
        say(missing.reason);
        return;
      }
      const drawn = paintDifference(el, a as LensCapture, b as LensCapture, {
        size: box,
        factor,
        density,
      });
      say(drawn === null ? UNDRAWN : null);
    } finally {
      for (const r of got)
        if (r.status === 'fulfilled' && 'bitmap' in r.value) r.value.bitmap.close();
    }
  };
  useCaptures(
    {
      enabled: status === true && pixels?.capture !== undefined,
      subscribe,
      capture: run,
      failed: say,
    },
    [
      pixels,
      status,
      lensId,
      reticle.x,
      reticle.y,
      size.width,
      size.height,
      slotScale.x,
      slotScale.y,
      factor,
      compare,
      dpr,
      density,
    ],
  );
  useCellLabel(status === true ? pixels : null, 0, () => {
    const [first] = requestsOf(pixels ?? null, lens, settings, reticle, size, slotScale);
    const request = first && { ...first, doc: canvas.current?.ownerDocument };
    return pixels && request && differenceLabel(pixels, request);
  });
  const reason = status === true ? said : unavailableText('pixels', status);
  // A message stands in for the image: what was drawn before it no longer answers.
  useEffect(() => {
    const el = canvas.current;
    if (reason !== null && el) el.getContext('2d')?.clearRect(0, 0, el.width, el.height);
  }, [reason]);
  return (
    <div className="lk-lens-slot" data-view="difference">
      <canvas ref={canvas} className="lk-lens-difference" hidden={reason !== null} />
      {reason ? <LensReason>{reason}</LensReason> : null}
    </div>
  );
}

/**
 * Attaches the chosen source to the lens's interior: the story as it is, the
 * compared render (Swap), or both (Split), each side the whole interior clipped
 * to its half of the seam so the two line up. With no source, or one that is
 * unavailable, it says why and falls back to the first that answers.
 */
export function LensSlot<C>(props: LensSlotProps<C>) {
  const { lens, settings, sources, reticle, size, slotScale } = props;
  const { source, reason } = useLensResolution(settings.source, sources, {
    lensId: lens.lensId,
    reticle,
  });
  if (settings.compare !== null && settings.view === 'difference')
    return <LensDifference {...props} />;
  const requests = requestsOf(source, lens, settings, reticle, size, slotScale);
  const sides = lensSides(settings);
  const wantsGrid = settings.readouts.includes('grid');
  const split = sides.length > 1;
  const { seamX } = splitRects({ x: 0, y: 0, ...size }, settings.seam);
  const sideRequests = (side: LensSide) => requestsForSide(requests, side);
  return (
    <div
      className="lk-lens-slot"
      data-view={split ? 'split' : undefined}
      style={split ? seamStyle(seamX) : undefined}
    >
      {source
        ? sides.map((side, i) => (
            <div key={side} className="lk-lens-side" data-side={side}>
              {sideRequests(side).map((request, j) => (
                <LensCell
                  key={`${source.kind}:${request.dpr}`}
                  source={source}
                  request={request}
                  place={i * requests.length + j}
                  grid={wantsGrid && source.kind === 'pixels' && source.capture !== undefined}
                />
              ))}
            </div>
          ))
        : null}
      {split ? <div className="lk-lens-seam" /> : null}
      {reason ? <LensReason>{reason}</LensReason> : null}
    </div>
  );
}

import { useLatest } from '@weasel-js/react';
import { clientToCanvas } from '@weasel-js/routing';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CameraContext, type CameraContextValue, CameraScope } from '../../canvas/cameraScope';
import { LoupeSwitchContext } from '../../trial/loupeSwitch';
import type { LoupePoint } from '../lens/lensTypes';
import { LensRegionsContext } from '../regions/lensRegionContext';
import type { LensSource } from '../sources/lensSource';
import { hostCornerRadius } from './cornerRadius';
import type { LensCorner } from './insideLens';
import { LoupeBubble } from './LoupeBubble';
import { LoupeGestures } from './LoupeGestures';
import { showInTopLayer } from './liteSeat';
import { liteSourceOf } from './liteSource';
import { LabOwnedLiteContext, type ReadThroughLens, useSecondLoupeWarning } from './secondLoupe';
import { type LoupeLens, type LoupeOptions, type ResolvedLoupe, resolveLoupe } from './types';
import { useRoutedRemeasure } from './useHostMoves';
import { useLensDamage } from './useLensDamage';
import { clientPointIn, type LitePlacement, useLitePlacement } from './useLitePlacement';
import { useCarriedTheme, useLiteSlot } from './useLiteSlot';
import { type LoupeState, useLoupe } from './useLoupe';

/** Props for `<LiteLoupe>`. */
export interface LiteLoupeProps extends LoupeOptions {
  /** What the lens shows: a `LensSource` such as `createPixelSource`'s. Omitted, the region under the reticle's,
   *  inside a lab's regions. */
  source?: LensSource<unknown>;
  /** Whether the lens is on. Omitted, it follows the trial's toolbar toggle, and is off outside a trial.
   *  Hold-to-peek shows it either way. */
  enabled?: boolean;
  /** Whether a click on the host picks the color under it. Omitted, the trial's eyedropper toggle. */
  dropping?: boolean;
  /** Told each picked color. Omitted, the trial's readout. */
  onPick?: (hex: string) => void;
  /** The element the lens tracks. Defaults to the camera around it, and outside one to a box wrapped around
   *  `children`. */
  hostRef?: RefObject<HTMLElement | null>;
  children?: ReactNode;
}

/** The element the lens tracks: `hostRef`'s, the camera's, or else `own`, a box wrapped around the children. */
function useLiteHost(
  hostRef: RefObject<HTMLElement | null> | undefined,
  camera: CameraContextValue | null,
) {
  const own = useRef<HTMLDivElement | null>(null);
  const cameraHost = useMemo<RefObject<HTMLElement | null> | null>(
    () =>
      camera
        ? {
            get current() {
              return camera.element();
            },
          }
        : null,
    [camera],
  );
  const host = hostRef ?? cameraHost ?? own;
  return { host, own, wraps: host === own };
}

/** `options` with every default filled in, reporting through `onLens`; the same object until one changes. */
function useResolvedLite(options: LoupeOptions, onLens: LoupeOptions['onLens']): ResolvedLoupe {
  const { factor, minFactor, maxFactor, mode, diameter, shape, place, hollow, peekKey } = options;
  const { onColorChange } = options;
  return useMemo(
    () =>
      resolveLoupe({
        factor,
        minFactor,
        maxFactor,
        mode,
        diameter,
        shape,
        place,
        hollow,
        onLens,
        peekKey,
        onColorChange,
      }),
    [
      factor,
      minFactor,
      maxFactor,
      mode,
      diameter,
      shape,
      place,
      hollow,
      onLens,
      peekKey,
      onColorChange,
    ],
  );
}

/** The color `shows` has at a host point, or, given the lens a pick is made through, what that lens shows there. */
function useLiteSample(
  shows: LensSource<unknown> | null,
  hostRef: RefObject<HTMLElement | null>,
  lensId: string,
) {
  return useCallback(
    (p: LoupePoint, through?: LoupeLens) => {
      const at = hostRef.current;
      const doc = at?.ownerDocument;
      const lens = through && { lensId, reticle: clientPointIn(at, through.shows), doc };
      return shows?.sample?.(clientPointIn(at, p), lens, doc) ?? null;
    },
    [shows, hostRef, lensId],
  );
}

/** Hands the lab whose own loupe this lens is, if it is one, how to read a color through it. */
function useReadByLab(host: RefObject<HTMLElement | null>, read: LoupeState['read']): void {
  const labRef = useContext(LabOwnedLiteContext);
  useLayoutEffect(() => {
    if (!labRef) return;
    const through: ReadThroughLens = (client, doc = document) => {
      const el = host.current;
      if (el?.ownerDocument !== doc) return null;
      const at = clientToCanvas(el, client.x, client.y);
      return at && read({ x: at[0], y: at[1] });
    };
    labRef.current = through;
    return () => {
      if (labRef.current === through) labRef.current = null;
    };
  }, [labRef, host, read]);
}

/**
 * One hover lens over a host, and nothing else: no lens scene, no lens actions, no history. Its interior is a
 * `LensSource`, the same sources `<LensOverlay>` draws through, and it renders out of the host (into the lab body
 * around it, or else the nearest portal host) so `place` can put it anywhere.
 *
 * It is for a host outside a lab. Inside a lab that mounts a loupe it is a second magnifier beside the lab's, and warns
 * once in development: pass `loupe={LOUPE_LITE}` for a lite lab lens, and declare what a lens shows with
 * `<LensRegion>`. Under `loupe={false}` it works, peek-only, since the trial offers no Loupe toggle.
 */
export function LiteLoupe({
  source,
  enabled,
  dropping,
  onPick,
  hostRef,
  children,
  ...liteOptions
}: LiteLoupeProps) {
  const camera = useContext(CameraContext);
  const loupeSwitch = useContext(LoupeSwitchContext);
  const regions = useContext(LensRegionsContext);
  useSecondLoupeWarning();
  const { host, own, wraps } = useLiteHost(hostRef, camera);
  const hostLatest = useLatest(host);
  const damage = useLensDamage(liteOptions.hollow, liteOptions.onLens, hostLatest);
  const options = useResolvedLite(liteOptions, damage.report);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const routed = !source && regions ? liteSourceOf(regions, options.mode) : null;
  const shows = source ?? routed;

  const lensId = useId();
  const sample = useLiteSample(shows, host, lensId);
  const subscribeResample = useMemo(
    () => (shows ? (fn: () => void) => shows.subscribe(fn) : undefined),
    [shows],
  );

  /** The bubble as last drawn, which the pick reads its corners off. */
  const drawnRef = useRef<{ bubble: HTMLElement; placement: LitePlacement } | null>(null);
  const cornerRadius = useCallback((corner: LensCorner) => {
    const at = drawnRef.current;
    return at && hostCornerRadius(at.bubble, at.placement, corner);
  }, []);

  const loupe = useLoupe({
    options,
    hostRef: host,
    enabled: enabled ?? loupeSwitch?.on ?? false,
    sample,
    subscribeResample,
    dropping: dropping ?? loupeSwitch?.dropper,
    onPick: onPick ?? loupeSwitch?.pick,
    cornerRadius,
  });

  const { moved: damageMoved } = damage;
  // biome-ignore lint/correctness/useExhaustiveDependencies: hostRevision signals a new footprint
  useLayoutEffect(() => {
    if (loupe.visible) damageMoved();
  }, [damageMoved, loupe.visible, loupe.hostRevision]);
  useReadByLab(host, loupe.read);
  useRoutedRemeasure(routed, host, loupe.visible, loupe.resample, loupe.hostRevision);
  const [refused, setRefused] = useState<HTMLElement | null>(null);
  const placement = useLitePlacement(host, loupe.visible, loupe.lens, refused, loupe.hostRevision);
  const topLayer = placement?.topLayer ?? false;
  const placedHost = placement?.host;
  const attachLens = useCallback(
    (el: HTMLDivElement | null) => {
      setSlot(el);
      if (el && placedHost && topLayer && !showInTopLayer(el)) setRefused(placedHost);
    },
    [placedHost, topLayer],
  );
  useLayoutEffect(() => {
    drawnRef.current = slot && placement && { bubble: slot, placement };
  }, [slot, placement]);
  const drawn = placement && {
    width: placement.lens.width * placement.scale.x,
    height: placement.lens.height * placement.scale.y,
  };
  useLiteSlot(
    slot,
    options.hollow ? null : shows,
    placement &&
      drawn && {
        lensId,
        reticle: placement.reticle,
        factor: placement.lens.factor,
        slotScale: placement.slotScale,
        dpr: placement.dpr,
        ...drawn,
      },
  );
  useCarriedTheme(slot, placement?.carried);

  // Outside the visibility gate: hold-to-peek is what raises a lens that is down.
  const gestures = (
    <CameraScope>
      <LoupeGestures
        hostRef={host}
        input={loupe.input}
        peekKey={options.peekKey}
        dropping={dropping ?? loupeSwitch?.dropper}
      />
    </CameraScope>
  );
  const lens =
    placement && drawn ? (
      <LoupeBubble
        aim={placement.aim}
        diameter={drawn}
        shape={placement.lens.shape}
        hollow={options.hollow}
        into={placement.into}
        fixed={placement.fixed}
        hostRef={attachLens}
      />
    ) : null;

  if (wraps)
    return (
      <div ref={own} className="lk-loupe-host">
        {children}
        {gestures}
        {lens}
      </div>
    );
  return (
    <>
      {children}
      {gestures}
      {lens}
    </>
  );
}

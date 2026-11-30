import { useLatest } from '@weasel-js/react';
import { canvasToClient, clientToCanvas } from '@weasel-js/routing';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CameraContext, type CameraContextValue, CameraScope } from '../../canvas/cameraScope';
import { LoupeSwitchContext } from '../../trial/loupeSwitch';
import type { LoupePoint } from '../lens/lensTypes';
import { LensRegionsContext } from '../regions/lensRegionContext';
import type { LensSource } from '../sources/lensSource';
import { LoupeBubble } from './LoupeBubble';
import { LoupeGestures } from './LoupeGestures';
import { regionSourceAt } from './regionSource';
import { type LoupeOptions, type ResolvedLoupe, resolveLoupe } from './types';
import { useLensDamage } from './useLensDamage';
import { useLiteSlot } from './useLiteSlot';
import { useLoupe } from './useLoupe';

/** The {@link LoupeOptions} a lite loupe takes: its interior comes from a `LensSource`, never a painter. */
type LiteOptions = Omit<LoupeOptions, 'render' | 'sceneView' | 'source'>;

/** Props for `<LiteLoupe>`. */
export interface LiteLoupeProps extends LiteOptions {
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
function useResolvedLite(options: LiteOptions, onLens: LoupeOptions['onLens']): ResolvedLoupe {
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

/** A host point in client px. */
function clientOf(host: HTMLElement | null, p: LoupePoint): LoupePoint {
  if (!host) return p;
  const [x, y] = canvasToClient(host, p.x, p.y);
  return { x, y };
}

/** Where a lens out of `host` renders: the lab body around it, else the document's body. */
function portalOf(host: HTMLElement | null): HTMLElement | null {
  return host?.closest<HTMLElement>('.lk-lab__body') ?? host?.ownerDocument.body ?? null;
}

/** A client point in `into`'s own px, or as it is on the body, where the lens is fixed to the viewport. */
function placeIn(into: HTMLElement, client: LoupePoint): LoupePoint {
  if (into === into.ownerDocument.body) return client;
  const [x, y] = clientToCanvas(into, client.x, client.y);
  return { x, y };
}

/**
 * One hover lens over a host, and nothing else: no lens scene, no lens actions, no history. Its interior is a
 * `LensSource`, the same sources `<LensOverlay>` draws through, and it renders out of the host (into the lab body
 * around it, or the document's body) so `place` can put it anywhere.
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
  const { host, own, wraps } = useLiteHost(hostRef, camera);
  const hostLatest = useLatest(host);
  const reportLens = useLensDamage(liteOptions.hollow, liteOptions.onLens, hostLatest);
  const options = useResolvedLite(liteOptions, reportLens);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const slotRef = useLatest(slot);

  // A lens told whether it is on has no use for the trial's toggle.
  const mount = enabled === undefined ? loupeSwitch?.mount : undefined;
  useEffect(() => mount?.(), [mount]);

  const sourceAt = useCallback(
    (client: LoupePoint) =>
      source ??
      (regions
        ? regionSourceAt(
            regions,
            hostLatest.current.current?.ownerDocument ?? document,
            client,
            slotRef.current,
          )
        : null),
    [source, regions, hostLatest, slotRef],
  );
  const sample = useCallback(
    (p: LoupePoint) => {
      const client = clientOf(hostLatest.current.current, p);
      return sourceAt(client)?.sample?.(client) ?? null;
    },
    [sourceAt, hostLatest],
  );
  const subscribeResample = useMemo(
    () => (source ? (fn: () => void) => source.subscribe(fn) : undefined),
    [source],
  );

  const loupe = useLoupe({
    options,
    hostRef: host,
    enabled: enabled ?? loupeSwitch?.on ?? false,
    sample,
    subscribeResample,
    dropping: dropping ?? loupeSwitch?.dropper,
    onPick: onPick ?? loupeSwitch?.pick,
  });

  const el = host.current;
  const { center, shows, width, height, factor, shape } = loupe.lens;
  const reticle = clientOf(el, shows);
  const into = loupe.visible ? portalOf(el) : null;
  const shown = into && !options.hollow ? sourceAt(reticle) : null;
  const dpr = el?.ownerDocument.defaultView?.devicePixelRatio ?? 1;
  useLiteSlot(slot, shown, { reticle, factor, width, height, dpr });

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
  const lens = into ? (
    <LoupeBubble
      aim={placeIn(into, clientOf(el, center))}
      diameter={{ width, height }}
      shape={shape}
      hollow={options.hollow}
      into={into}
      hostRef={setSlot}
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

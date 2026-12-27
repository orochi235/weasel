import {
  createEyedropperModel,
  LOUPE_WHEEL_RATE,
  type LoupeInputApi,
  type LoupeMode,
  type LoupeModel,
  type LoupePoint,
} from '@weasel-js/loupe';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { type RefObject, useCallback, useEffect, useReducer, useRef } from 'react';
import {
  createHostLoupeInput,
  createHostLoupeModel,
  type HostPointer,
  hostPointOf,
  leaveHost,
  stillOver,
} from './hostLoupe';
import { squareRadiusOf } from './LoupeBubble';
import type { LoupeLens, ResolvedLoupe } from './types';
import { useFollowHost } from './useFollowHost';
import { useLensReport } from './useLensReport';

/** Options for {@link useLoupe}. */
export interface UseLoupeOptions {
  options: ResolvedLoupe;
  /** The element the lens tracks the pointer across: aims are taken in its box. */
  hostRef: RefObject<HTMLElement | null>;
  /** Whether the loupe is turned on. Hold-to-peek shows it regardless. */
  enabled: boolean;
  /** Hex color at a host point. Omitted, the loupe reports no color — which
   *  is the honest answer for a surface with no pixels to read. `through` is
   *  the lens for a pick inside it: `p` is then the point it shows there. */
  sample?: (p: LoupePoint, through?: LoupeLens) => string | null;
  /** Run `fn` whenever what `sample` reads changes without the aim moving — a
   *  canvas that animates, or a frame that arrives after the aim did; returns
   *  an unsubscribe. While the lens is up, each call samples the aim again, on
   *  top of the sample every aim takes at once. Omitted, color changes only on
   *  an aim. */
  subscribeResample?: (fn: () => void) => () => void;
  /** Whether the eyedropper is on: a click on the host picks the color under
   *  it through `sample`, and one inside the lens what the lens shows there. */
  dropping?: boolean;
  /** Called with the color a pick lands on, from the eyedropper or the lens. */
  onPick?: (hex: string) => void;
}

/** A loupe as a React view reads it. */
export interface LoupeState {
  /** Whether the lens should be drawn. */
  visible: boolean;
  /** Where it is aimed, in the host's own pixels. */
  aim: LoupePoint;
  /** The wheel's magnification. What the lens shows at is `lens.factor`. */
  factor: number;
  /** The box the lens is drawn in, and what it shows. */
  lens: LoupeLens;
  mode: LoupeMode;
  color: string | null;
  setMode: (mode: LoupeMode) => void;
  setFactor: (factor: number) => void;
  /** Sample the aim again, for pixels that changed under a still aim. */
  resample: () => void;
  /** Sample what the lens shows at a point inside it, or at the aim given none. `null`, reporting nothing, for a point
   *  outside the lens as drawn. */
  pick: (p?: LoupePoint) => string | null;
  /** The color the lens shows at a host point, as `pick` samples it but reporting nothing. `null` while the lens is
   *  down or, as drawn, does not cover the point. */
  read: (p: LoupePoint) => { hex: string | null } | null;
  /** What `<LoupeGestures>` drives the lens through. Stable for the life of
   *  the hook, so registering the actions on it does not churn. */
  input: LoupeInputApi;
}

/** Whether the lens is up: the pointer is over the host, and the loupe is on or peeked. */
function lensShown(over: boolean, enabled: boolean, peeking: boolean): boolean {
  return over && (enabled || peeking);
}

/** Whether a host point falls inside the lens as drawn: the ellipse a round one is clipped to, or a square one's box
 *  with its corners rounded by `radius`. */
function insideLens(lens: LoupeLens, p: LoupePoint, radius: number): boolean {
  const dx = Math.abs(p.x - lens.center.x);
  const dy = Math.abs(p.y - lens.center.y);
  const hw = lens.width / 2;
  const hh = lens.height / 2;
  if (lens.shape === 'circle') return (dx / hw) ** 2 + (dy / hh) ** 2 <= 1;
  if (dx > hw || dy > hh) return false;
  const r = Math.min(radius, hw, hh);
  const cx = dx - (hw - r);
  const cy = dy - (hh - r);
  return cx <= 0 || cy <= 0 || cx * cx + cy * cy <= r * r;
}

/** The box the lens is drawn in and what it shows: where the host's `place` puts it, asked only while the lens
 *  is up because it may measure the host's layout, and otherwise centered on the aim. */
function lensOf(
  options: Pick<ResolvedLoupe, 'place' | 'shape' | 'diameter'>,
  model: LoupeModel,
  visible: boolean,
): LoupeLens {
  const placed = visible
    ? (options.place?.({ aim: model.aim, factor: model.factor }) ?? null)
    : null;
  if (!placed) {
    const { aim, factor } = model;
    return {
      center: aim,
      shows: aim,
      width: options.diameter,
      height: options.diameter,
      factor,
      shape: options.shape,
    };
  }
  return {
    center: placed.center,
    shows: placed.shows ?? placed.center,
    width: placed.width,
    height: placed.height,
    factor: placed.factor ?? model.factor,
    shape: options.shape,
  };
}

/** Walk `model`'s factor by one wheel notch of `deltaY` at `rate`. */
function magnify(model: LoupeModel | null, deltaY: number, rate: number): void {
  if (model) model.setFactor(model.factor * Math.exp(-deltaY * rate));
}

/** `factor` only opens the model, but `mode` and the bounds are the props' to change: the model follows them, and a
 *  new bound clamps the factor it holds. */
function useFollowOptions(
  model: LoupeModel,
  { mode, minFactor, maxFactor }: Pick<ResolvedLoupe, 'mode' | 'minFactor' | 'maxFactor'>,
): void {
  useEffect(() => {
    model.setMode(mode);
  }, [model, mode]);
  useEffect(() => {
    model.setFactor(Math.min(maxFactor, Math.max(minFactor, model.factor)));
  }, [model, minFactor, maxFactor]);
}

/** A client point as a pointer's. */
const clientOf = (p: LoupePoint) => ({ clientX: p.x, clientY: p.y });

/** Keeps the model's color current without an aim: on each `subscribeResample` call while the lens is up, and once the
 *  lens goes up or down, the sampler is replaced, or the subscription changes. A lens that is down has no color. */
function useCurrentColor(
  model: LoupeModel,
  visible: boolean,
  { sample, subscribeResample }: Pick<UseLoupeOptions, 'sample' | 'subscribeResample'>,
): void {
  useEffect(() => {
    return visible ? subscribeResample?.(() => model.resample()) : undefined;
  }, [visible, subscribeResample, model]);
  // After subscribing: a child's effect (a source taking the first hold) can provoke a frame before that one runs.
  // Never in a cleanup, which on unmount would dispose the model for good.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each is a change that can leave the color stale, and the effect's job is to re-run on it
  useEffect(() => {
    model.resample();
  }, [visible, sample, subscribeResample, model]);
}

/** Whether a host point falls inside the lens as last drawn. Stable. */
function useInLens(
  lensRef: { readonly current: LoupeLens },
  hostRefRef: { readonly current: RefObject<HTMLElement | null> },
): (p: LoupePoint) => boolean {
  return useCallback(
    (p) => insideLens(lensRef.current, p, squareRadiusOf(hostRefRef.current.current)),
    [lensRef, hostRefRef],
  );
}

/** The one pick through the lens, a gesture's or a caller's: `holds` says whether the lens as drawn covers a host point,
 *  and `pick` is the model's, which takes nothing at a point it does not. `throughRef` holds the lens while the model
 *  samples through it, and `quietRef` is set while `read` does, whose pick is reported to nobody. */
function useLensPick(
  model: LoupeModel,
  shown: () => boolean,
  inLens: (p: LoupePoint) => boolean,
  lensRef: { readonly current: LoupeLens },
  throughRef: { current: LoupeLens | null },
  quietRef: { current: boolean },
) {
  const holds = useCallback((p: LoupePoint): boolean => shown() && inLens(p), [shown, inLens]);
  const pick = useCallback(
    (p?: LoupePoint): string | null => {
      if (!p) return model.pick();
      throughRef.current = lensRef.current;
      try {
        return model.pick(p);
      } finally {
        throughRef.current = null;
      }
    },
    [model, lensRef, throughRef],
  );
  const read = useCallback(
    (p: LoupePoint) => {
      if (!holds(p)) return null;
      quietRef.current = true;
      try {
        return { hex: pick(p) };
      } finally {
        quietRef.current = false;
      }
    },
    [holds, pick, quietRef],
  );
  return { holds, pick, read };
}

/** `aimAtPointer` aims the model at the pointer's last spot over the host, which an event there has just given.
 *  `followPointer` does for a pointer that has not moved since, as under a lens turned on or a host that moved, and
 *  counts it as having left where the host is no longer under it. Stable, because the loupe's `input` captures them
 *  once. */
function usePointerAim(
  modelRef: { readonly current: LoupeModel | null },
  hostRefRef: { readonly current: RefObject<HTMLElement | null> },
  pointer: HostPointer,
  enabled: boolean,
  changed: () => void,
): { aimAtPointer: () => void; followPointer: () => void } {
  const aimAtPointer = useCallback((): void => {
    const at = hostPointOf(hostRefRef.current.current, pointer);
    if (at) modelRef.current?.aimAt(at);
  }, [modelRef, hostRefRef, pointer]);
  const followPointer = useCallback((): void => {
    if (!pointer.over) return;
    if (stillOver(pointer)) aimAtPointer();
    else {
      leaveHost(pointer);
      changed();
    }
  }, [pointer, aimAtPointer, changed]);
  // Turning the loupe off with the pointer still inside must put the lens away,
  // and the model only reconsiders on an aim; turning it on must open the lens
  // where the pointer already is, which the model takes only once it is on.
  useEffect(() => {
    if (enabled) followPointer();
    changed();
  }, [enabled, followPointer, changed]);
  return { aimAtPointer, followPointer };
}

/** Whether the hook's host has unmounted. The model holds no resources, and `dispose` is one-way, so unmounting only
 *  reports the lens gone: disposing instead leaves StrictMode's mount / unmount / remount with a dead model that
 *  ignores every aim. */
function useGoneRef(): { readonly current: boolean } {
  const goneRef = useRef(false);
  useEffect(() => {
    goneRef.current = false;
    return () => {
      goneRef.current = true;
    };
  }, []);
  return goneRef;
}

/**
 * Binds `@weasel-js/loupe`'s model to a host element.
 *
 * Its input is not here: the pointer's moves and its leaving, the peek key and
 * the wheel are `loupe.aim`, `loupe.leave`, `loupe.peek` and `loupe.magnify`,
 * routed through the gesture dispatcher that `<LoupeGestures>` mounts on the
 * same host, driving `input`. Without `<LoupeGestures>` the lens never aims.
 */
export function useLoupe({
  options,
  hostRef,
  enabled,
  sample,
  subscribeResample,
  dropping = false,
  onPick,
}: UseLoupeOptions): LoupeState {
  const [, bump] = useReducer((n: number) => n + 1, 0);

  const pointer = useRef<HostPointer>({
    over: false,
    host: null,
    client: null,
    peeking: false,
  }).current;
  const enabledRef = useLatest(enabled);
  const sampleRef = useLatest(sample);
  const onColorChangeRef = useLatest(options.onColorChange);
  const droppingRef = useLatest(dropping);
  const onPickRef = useLatest(onPick);
  const dropperRef = useRef<ReturnType<typeof createEyedropperModel> | null>(null);
  dropperRef.current ??= createEyedropperModel({
    sample: (p) => sampleRef.current?.(p) ?? null,
    onPick: (hex) => onPickRef.current?.(hex),
  });

  // Reads nothing but refs, so it is stable and an effect may depend on it.
  const shown = useCallback(
    (): boolean => lensShown(pointer.over, enabledRef.current, pointer.peeking),
    [enabledRef, pointer],
  );

  const throughRef = useRef<LoupeLens | null>(null);
  const quietRef = useRef(false);
  const optionsRef = useLatest(options);
  const modelRef = useRef<LoupeModel | null>(null);
  modelRef.current ??= createHostLoupeModel(() => optionsRef.current, {
    lens: () => lensRef.current,
    inLens: (p) => inLens(p),
    sample: (p) => sampleRef.current?.(p, throughRef.current ?? undefined) ?? null,
    shown,
    gone: () => goneRef.current,
    changed: bump,
    onColorChange: (hex) => {
      bump();
      onColorChangeRef.current?.(hex);
    },
    onPick: (hex) => {
      if (!quietRef.current) onPickRef.current?.(hex);
    },
  });
  const model = modelRef.current;

  const goneRef = useGoneRef();
  // After `useGoneRef`'s effect, so a remount marks the lens alive before the model is told to follow the props.
  useFollowOptions(model, options);

  const hostRefRef = useLatest(hostRef);
  const { aimAtPointer, followPointer } = usePointerAim(
    modelRef,
    hostRefRef,
    pointer,
    enabled,
    bump,
  );

  // Off as soon as this render's `enabled` is, but on only once `enabledRef`
  // has committed it and the effect above has aimed the model at the pointer,
  // so the lens never opens on the aim it had before.
  const visible = lensShown(pointer.over, enabled && enabledRef.current, pointer.peeking);

  const lens = lensOf(options, model, visible);
  const lensRef = useLatest(lens);
  const inLens = useInLens(lensRef, hostRefRef);

  useLensReport(options.onLens, visible ? lens : null);
  useCurrentColor(model, visible, { sample, subscribeResample });

  const { holds, pick, read } = useLensPick(model, shown, inLens, lensRef, throughRef, quietRef);

  const wheelRateRef = useLatest(useKitSetting('loupe.wheelRate') ?? LOUPE_WHEEL_RATE);
  const inputRef = useRef<LoupeInputApi | null>(null);
  inputRef.current ??= createHostLoupeInput(pointer, {
    shown,
    host: () => hostRefRef.current.current,
    aimAtPointer,
    followPointer,
    changed: bump,
    magnifyBy: (deltaY) => magnify(modelRef.current, deltaY, wheelRateRef.current),
    dropping: () => droppingRef.current,
    pickAtPointer: (client) => {
      const host = hostRefRef.current.current;
      const at = hostPointOf(host, client ? { ...pointer, client: clientOf(client) } : pointer);
      if (at && holds(at)) pick(at);
      else if (at) void dropperRef.current?.pick(at);
    },
  });

  const input = inputRef.current;
  useFollowHost(hostRef, visible, pointer, { leave: input.leave, followPointer });

  return {
    visible,
    aim: model.aim,
    factor: model.factor,
    lens,
    mode: model.mode,
    color: model.color,
    setMode: model.setMode,
    setFactor: model.setFactor,
    resample: model.resample,
    pick,
    read,
    input,
  };
}

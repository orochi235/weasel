import { composedParentOf } from '@weasel-js/gestures';
import {
  createLoupeModel,
  type LoupeInputApi,
  type LoupeModel,
  type LoupePoint,
} from '@weasel-js/loupe';
import { clientToCanvas } from '@weasel-js/routing';
import type { LoupeLens, ResolvedLoupe } from './types';

/** What the model asks of the host, each read live: the lens's box, the host's pixels, and whether the lens is
 *  up or its host gone. */
export interface HostLoupeSurface {
  lens: () => LoupeLens;
  /** Whether a host point falls inside the lens as drawn. */
  inLens: (p: LoupePoint) => boolean;
  sample: (p: LoupePoint, throughLens?: boolean) => string | null;
  shown: () => boolean;
  gone: () => boolean;
  /** The model changed: render again. */
  changed: () => void;
  onColorChange: (hex: string | null) => void;
  onPick: (hex: string) => void;
}

/** `@weasel-js/loupe`'s model over a host element. `options` is read live: `mode` and `factor` open the
 *  model, and the bounds clamp every later factor. */
export function createHostLoupeModel(
  options: () => Pick<ResolvedLoupe, 'mode' | 'factor' | 'minFactor' | 'maxFactor'>,
  host: HostLoupeSurface,
): LoupeModel & Required<Pick<LoupeModel, 'colorAt'>> {
  const opening = options();
  return createLoupeModel({
    mode: opening.mode,
    factor: opening.factor,
    get minFactor() {
      return options().minFactor;
    },
    get maxFactor() {
      return options().maxFactor;
    },
    onColorChange: host.onColorChange,
    onPick: host.onPick,
    surface: {
      lens: () => {
        const { center, shows, width, height, factor } = host.lens();
        return {
          x: center.x - width / 2,
          y: center.y - height / 2,
          width,
          height,
          shows,
          factor,
        };
      },
      inLens: host.inLens,
      // The lens follows the pointer and is painted over the host rather than
      // into it, so it is never part of the picture being magnified.
      covers: () => false,
      sample: host.sample,
      hidden: () => !host.shown(),
      gone: host.gone,
      changed: host.changed,
    },
  });
}

/** The pointer as the loupe knows it, changed by each input event. */
export interface HostPointer {
  /** Whether it is over the host. */
  over: boolean;
  /** The host element it was last over: the ref it came from can hold another by now. */
  host: HTMLElement | null;
  /** Where it last was over the host, in client px. The model ignores aims
   *  while the lens is down, so this is what the lens opens at. */
  client: { clientX: number; clientY: number } | null;
  /** Whether hold-to-peek is down. */
  peeking: boolean;
}

/** Whether the pointer's last spot still lies over the host it entered: what a hit test finds there is the host or
 *  something drawn in it. True where the document has no hit test to ask. */
export function stillOver({ host, client }: HostPointer): boolean {
  if (!host || !client) return false;
  const root = host.getRootNode() as Document | ShadowRoot;
  if (typeof root.elementFromPoint !== 'function') return true;
  let at = root.elementFromPoint(client.clientX, client.clientY);
  while (at && at !== host) at = composedParentOf(at);
  return at !== null;
}

/** The pointer has left the host. */
export function leaveHost(pointer: HostPointer): void {
  pointer.over = false;
  pointer.host = null;
  pointer.client = null;
}

/** Where the pointer last was over `host`, in the host's own pixels; null with no host or no such spot, or while
 *  a transform flattens the host. */
export function hostPointOf(host: HTMLElement | null, pointer: HostPointer): LoupePoint | null {
  const p = pointer.client;
  if (!host || !p) return null;
  const at = clientToCanvas(host, p.clientX, p.clientY);
  return at && { x: at[0], y: at[1] };
}

/** What the loupe's input reaches past the pointer. */
export interface HostLoupeInputDeps {
  shown: () => boolean;
  host: () => HTMLElement | null;
  /** Aim the model at the pointer's last spot over the host. */
  aimAtPointer: () => void;
  /** The same for a pointer that may not be over the host anymore, which then has left it. */
  followPointer: () => void;
  /** Pick at `client`, the click's point, or at the pointer's last spot over the host when it is null. */
  pickAtPointer: (client: { x: number; y: number } | null) => void;
  magnifyBy: (deltaY: number) => void;
  dropping: () => boolean;
  /** Something the render reads changed. */
  changed: () => void;
}

/** The input `<LoupeGestures>` drives: each event updates `pointer` and tells the model or the render. */
export function createHostLoupeInput(
  pointer: HostPointer,
  deps: HostLoupeInputDeps,
): LoupeInputApi {
  const { shown, aimAtPointer, changed } = deps;
  return {
    shown,
    setPeeking: (on) => {
      if (pointer.peeking === on) return;
      pointer.peeking = on;
      if (on) deps.followPointer();
      changed();
    },
    magnifyBy: deps.magnifyBy,
    aimAt: (clientX, clientY) => {
      pointer.over = true;
      pointer.host = deps.host();
      pointer.client = { clientX, clientY };
      aimAtPointer();
      if (shown()) changed();
    },
    leave: () => {
      leaveHost(pointer);
      changed();
    },
    dropping: deps.dropping,
    pickAtPointer: (client) => deps.pickAtPointer(client ?? null),
  };
}

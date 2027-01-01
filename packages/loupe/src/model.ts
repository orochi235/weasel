import { createLatest } from '@weasel-js/registry';
import { clamp as clampTo, normalizeZoom } from '@weasel-js/geom';
import { type LoupePoint, type LoupeRect, loupeSourcePoint } from './geometry';
import { createLoupeAim, type LoupeAim, type LoupeAimMode } from './aim';

export type { LoupeAimMode };

/** How a loupe magnifies. `'vector'` re-renders the source through a zoomed-in
 *  view, so content stays sharp at any factor; `'pixel'` blows up the actual
 *  pixels the surface presented. */
export type LoupeMode = 'vector' | 'pixel';

/**
 * What a loupe needs from the surface it magnifies. A painter implements it,
 * and the model asks nothing about how the lens is drawn — only where it is,
 * what color is under a point, and whether anyone can still see it.
 */
export interface LoupeSurface {
  /**
   * The lens' rectangle, or `null` while it has none. A lens placed somewhere
   * other than centered on the aim also says what it shows: `shows` is the
   * surface point at its middle, and `factor` the magnification it shows it at.
   * Either one omitted is the aim, or the model's own factor.
   */
  lens(): (LoupeRect & { shows?: LoupePoint; factor?: number }) | null;
  /**
   * Does the lens show something at this point? True inside its real outline: not in the corners of a round lens's
   * rectangle, nor over a frame or a title bar round the picture.
   */
  inLens(p: LoupePoint): boolean;
  /**
   * Does the lens itself cover this point? A stationary lens does over its own
   * frame, which is what the freeze rule below is for; a lens that follows the
   * pointer never covers it and answers `false`.
   */
  covers(p: LoupePoint): boolean;
  /** Hex color at a surface point, or `null` where nothing is drawn there or the surface cannot say.
   *  Answered at once: a sampler that answers with a promise drives an eyedropper, not a loupe. */
  sample(p: LoupePoint, throughLens?: boolean): string | null;
  /**
   * Whether `sample` answers for the content at a point the lens covers, as a surface that draws the content again
   * can, rather than for what the lens put there. The aim is then sampled, and picked, under the lens too; `covers`
   * still freezes it. Omitted, a covered point has no color.
   */
  samplesUnder?(p: LoupePoint): boolean;
  /** Is the lens off screen? Aims are ignored while it is. */
  hidden(): boolean;
  /** Is the lens gone for good? The model tears itself down the next time it
   *  is called, or a frame lands, once it is. */
  gone(): boolean;
  /** Something the painter must redraw for has changed. */
  changed(): void;
  /**
   * Run `fn` after each frame the surface lands; returns an unsubscribe.
   * Implement it when `sample` reads pixels that only show an aim once a
   * frame has painted — a framebuffer read back. The model then samples the
   * aim on the next landed frame, so `color` settles a frame after the aim.
   * Omit it when `sample` can answer for a fresh aim right away.
   */
  subscribeFrame?(fn: () => void): () => void;
  /**
   * The content behind the surface, for one with a camera. A pinned aim is held as a content point, so it stays on
   * what it was put on while the camera pans and zooms. Without this a pin holds its surface point.
   */
  content?: LoupeContent;
}

/** A surface's way to the content it shows and back, through its camera as it is now. */
export interface LoupeContent {
  /** The content point under surface point `p`, in whatever space the content lives in (a canvas's world). */
  worldAt(p: LoupePoint): LoupePoint;
  /** Where content point `w` stands on the surface: the inverse of {@link worldAt}. */
  pointFor(w: LoupePoint): LoupePoint;
}

/** Options for {@link createLoupeModel}. */
export interface LoupeModelOptions {
  surface: LoupeSurface;
  mode?: LoupeMode;
  /** What the aim follows. Default `'follow'`; a model made `'pinned'` pins where its aim first is, the origin. */
  aimMode?: LoupeAimMode;
  /** Magnification. Default 8. Always positive and finite: a factor that is
   *  not becomes `ZOOM_FLOOR`, the same rule a view's zoom follows. */
  factor?: number;
  /** Bounds `factor` and `setFactor` clamp to. Unset means bounded only by that rule. */
  minFactor?: number;
  maxFactor?: number;
  /** Called with the hex color under the aim point whenever it changes: `null` once the aim is
   *  over a point the surface answers `null` for, where a pick takes nothing. */
  onColorChange?: (hex: string | null) => void;
  /** Called when a pick lands — an eyedropper on the magnified surface. Where
   *  the color goes is the consumer's business. */
  onPick?: (hex: string) => void;
  /** Called once when the model tears itself down, by `dispose()` or because the
   *  surface reported the lens gone, so the painter can drop what it was holding. */
  onDispose?: () => void;
}

/** Where a loupe is aimed, how far it magnifies, and what color it is over. */
export interface LoupeModel {
  readonly mode: LoupeMode;
  readonly aimMode: LoupeAimMode;
  readonly factor: number;
  /** Where the lens is aimed, in the surface's CSS px: the last aim it took, or, pinned, where its pin stands now. */
  readonly aim: LoupePoint;
  /** Hex color under the aim point. `null` before an aim is sampled, and where the surface answers `null`. */
  readonly color: string | null;
  setMode(mode: LoupeMode): void;
  setFactor(factor: number): void;
  /** Aim at a surface point. Ignored unless following, while the lens covers it or is hidden, and once the model is
   *  disposed. */
  aimAt(p: LoupePoint): void;
  /** Switch what the aim follows, the aim standing where it stands now (see {@link LoupeAimMode}). */
  setAimMode(mode: LoupeAimMode): void;
  /** Pin the aim at the content under surface point `p`. Ignored where `aimAt` would ignore it, the pin aside. */
  pinAt(p: LoupePoint): void;
  /** The content point the pin holds, in the space `surface.content` answers in (its surface point without one), or
   *  `null` while the aim follows. Give it to {@link holdPin} to put the pin back where it was. */
  readonly pin: LoupePoint | null;
  /** Pin the aim at content point `c`, one {@link pin} gave, wherever the camera has since moved it to on the
   *  surface. Ignored once the model is disposed. Takes the pin even where {@link pinAt} would refuse its point, so a
   *  pin put back is never lost. Samples its color once the lens is shown and the pin is uncovered or the surface
   *  `samplesUnder` it: on the next landed frame or, without `subscribeFrame`, on the next eligible call. */
  holdPin(c: LoupePoint): void;
  /** Sample what the lens shows at `p`, a point inside it, and report that to
   *  `onPick`. Omit `p` to pick at the aim point. `null` while the lens is hidden,
   *  for a `p` the surface says is not {@link LoupeSurface.inLens},
   *  and where the point sampled stands under the lens, unless the surface `samplesUnder` it. Leaves the aim alone. */
  pick(p?: LoupePoint): string | null;
  /** Read the same color as `pick` without reporting a pick. */
  colorAt?(p?: LoupePoint): string | null;
  /** The surface point whose color the surface presents at `p`: `p` itself where the lens does not cover it, the
   *  point the lens magnifies there where it does, and `null` where that point stands under the lens too, or where the
   *  lens covers `p` with something other than what it shows, such as its frame. An
   *  eyedropper over the same surface samples this rather than `p`. */
  sourceAt(p: LoupePoint): LoupePoint | null;
  /** Sample the aim again, now: the pixels under it changed without it moving.
   *  Reports through `onColorChange` like an aim does. Ignored while the lens
   *  covers the aim, unless the surface `samplesUnder` it. While the lens is hidden it reads nothing, so it forgets
   *  the color, reporting `null`, and the next one shown is reported afresh. */
  resample(): void;
  dispose(): void;
}

/** `surface`'s color at `p`, refusing a surface that answers later. */
function sampleNow(surface: LoupeSurface, p: LoupePoint, throughLens?: boolean): string | null {
  const hex: unknown = throughLens ? surface.sample(p, true) : surface.sample(p);
  if (typeof (hex as { then?: unknown } | null)?.then === 'function') {
    (hex as PromiseLike<unknown>).then(undefined, () => {});
    throw new TypeError(
      '[weasel loupe] A loupe surface answers at once, and its sample() answered with a promise. ' +
        'Give an asynchronous sampler to createEyedropperModel, and the loupe a surface that reads now.',
    );
  }
  return hex as string | null;
}

/** Is `p` out of sight: the lens hidden, or standing over it? */
const blind = (surface: LoupeSurface, p: LoupePoint) => surface.hidden() || surface.covers(p);

/** Whether the lens keeps `p`'s color from being sampled. */
const hides = (surface: LoupeSurface, p: LoupePoint) => surface.covers(p) && !surface.samplesUnder?.(p);

/** The surface point the lens shows at `p`, or `null` where it shows nothing. */
function throughLens(surface: LoupeSurface, p: LoupePoint, aim: LoupePoint, factor: number): LoupePoint | null {
  const rect = surface.inLens(p) ? surface.lens() : null;
  if (!rect) return null;
  return loupeSourcePoint(p, rect, rect.shows ?? aim, rect.factor ?? factor);
}

/** A loupe model's lifetime over `surface`: it ends on `dispose`, or once the surface reports the lens gone, and
 *  runs `onFrame` on each frame the surface lands until then. */
function createLoupeLife(surface: LoupeSurface, onDispose?: () => void) {
  let disposed = false;
  let unsubscribe: (() => void) | undefined;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    unsubscribe?.();
    onDispose?.();
  };
  // A lens can be taken away by whatever owns it, without coming back through
  // `dispose`. Every entry point follows it down rather than keep working for a
  // magnifier nobody can see.
  const ended = (): boolean => {
    if (disposed) return true;
    if (!surface.gone()) return false;
    dispose();
    return true;
  };
  const start = (onFrame: () => void) => {
    unsubscribe = surface.subscribeFrame?.(() => {
      if (!ended()) onFrame();
    });
    if (disposed) unsubscribe?.();
  };
  return { ended, dispose, start };
}

function createAimColor(
  surface: LoupeSurface, aim: LoupeAim, framed: boolean, ended: () => boolean, onChange?: (hex: string | null) => void,
) {
  let color: string | null = null;
  let sampledAt: LoupePoint | undefined;
  let requested = aim.mode !== 'follow';
  let sampling = false;
  const latest = createLatest();
  const report = (hex: string | null) => {
    if (hex === color) return;
    color = hex;
    onChange?.(hex);
  };
  const sample = (at = aim.now()) => {
    if (surface.hidden() || hides(surface, at)) return;
    const mine = latest.take();
    const wasSampling = sampling;
    const wasRequested = requested;
    requested = false;
    sampling = true;
    let hex: string | null;
    try {
      hex = sampleNow(surface, { x: at.x, y: at.y });
    } catch (err) {
      if (mine()) requested ||= wasRequested;
      throw err;
    } finally {
      sampling = wasSampling;
    }
    if (!mine() || ended()) return;
    sampledAt = at;
    report(hex);
  };
  return {
    get hex() { return color; },
    sample,
    settle() {
      if (sampling || (!requested && !sampledAt)) return;
      const at = aim.now();
      if (requested || at.x !== sampledAt?.x || at.y !== sampledAt?.y) sample(at);
    },
    request() {
      requested = true;
      if (!framed) sample();
    },
    forget() {
      requested ||= sampledAt !== undefined || sampling;
      sampledAt = undefined;
      latest.drop();
      report(null);
    },
  };
}

/**
 * Build the loupe's model over a surface. It holds the state a magnifier has —
 * aim, what it follows, factor, mode, color — and none of the drawing.
 */
export function createLoupeModel(opts: LoupeModelOptions): LoupeModel & Required<Pick<LoupeModel, 'colorAt'>> {
  const { surface } = opts;
  let mode: LoupeMode = opts.mode ?? 'vector';
  const clamp = (n: number): number =>
    normalizeZoom(clampTo(normalizeZoom(n), opts.minFactor ?? Number.NEGATIVE_INFINITY, opts.maxFactor ?? Number.POSITIVE_INFINITY));

  let factor = clamp(opts.factor ?? 8);
  const aim = createLoupeAim(surface, opts.aimMode ?? 'follow');
  const framed = !!surface.subscribeFrame;
  const life = createLoupeLife(surface, opts.onDispose);
  const color = createAimColor(surface, aim, framed, life.ended, opts.onColorChange);
  life.start(color.settle);
  if (!framed && aim.mode !== 'follow' && !life.ended()) color.settle();

  /** What the aim reads changed. */
  const aimed = () => {
    color.request();
    if (!life.ended()) surface.changed();
  };
  /** Whether the model has ended. With no frames to say when the lens shows again, each call that finds it live
   *  takes the sample an aim is owed. */
  const ended = (): boolean => {
    if (life.ended()) return true;
    if (framed) return false;
    color.settle();
    return life.ended();
  };
  const refuses = (p: LoupePoint) => life.ended() || blind(surface, p);

  const colorAt = (p?: LoupePoint): string | null => {
    if (ended() || surface.hidden()) return null;
    let at: LoupePoint | null = aim.now();
    if (p) at = throughLens(surface, p, at, factor);
    if (!at || hides(surface, at)) return null;
    const hex = sampleNow(surface, at, p !== undefined);
    return life.ended() ? null : hex;
  };

  return {
    get mode() { return mode; },
    get aimMode() { return aim.mode; },
    get factor() { return factor; },
    get aim() { return aim.now(); },
    get pin() { return aim.pinned; },
    get color() { return color.hex; },

    setMode(next) {
      if (ended() || next === mode) return;
      mode = next;
      aimed();
    },

    setFactor(next) {
      if (ended()) return;
      const clamped = clamp(next);
      if (clamped === factor) return;
      factor = clamped;
      surface.changed();
    },

    aimAt(p) {
      if (life.ended()) return;
      if (blind(surface, p) || aim.mode !== 'follow') {
        if (!framed) color.settle();
        return;
      }
      aim.follow(p);
      aimed();
    },

    setAimMode(next) {
      if (life.ended()) return;
      if (!aim.setMode(next)) {
        if (!framed) color.settle();
        return;
      }
      aimed();
    },

    pinAt(p) {
      if (refuses(p)) return;
      aim.pin(p);
      aimed();
    },

    holdPin(c) {
      if (life.ended()) return;
      aim.hold(c);
      aimed();
    },

    colorAt,

    pick(p) {
      const hex = colorAt(p);
      if (hex !== null) opts.onPick?.(hex);
      return hex;
    },

    sourceAt(p) {
      if (ended() || surface.hidden() || !surface.covers(p)) return { x: p.x, y: p.y };
      const at = throughLens(surface, p, aim.now(), factor);
      return at && !surface.covers(at) ? at : null;
    },

    resample() {
      if (ended()) return;
      if (surface.hidden()) color.forget();
      else color.sample();
    },

    dispose: life.dispose,
  };
}

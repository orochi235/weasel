import type { GlMat3, Path, Rect } from '@weasel-js/geom';
import { sameList, setOwn } from '@weasel-js/registry';
import type { DrawCommand } from '../DrawCommand';
import type { Effect } from '../effects/types';
import type { ShaderUniform } from '../shaders/registerProgram';

/** Everything a retained group's pixels were drawn under. Two keys that
 *  compare equal draw the same pixels. */
export interface RetainedKey {
  children: readonly DrawCommand[];
  /** The latest in-place refill of a text among `children` (`latestTextRefillIn`); absent counts as 0. */
  textRefill?: number;
  transform: GlMat3;
  paintFrame?: GlMat3;
  alpha: number;
  colorMatrix: Float32Array;
  viewMatrix: GlMat3 | undefined;
  screenMatrix?: GlMat3;
  /** Every clip enclosing the group, outermost first, its own last. */
  clips: readonly RetainedClip[];
  /** The group's own `effects` and `isolate`, for a group that owns a surface. */
  effects?: readonly Effect[];
  isolate?: boolean;
  /** The rect of the drawing buffer the target it composites into holds,
   *  when that is not the drawing buffer: a group's effects buffer. */
  window?: Rect;
}

/** A clip path and the transform it is in. */
export interface RetainedClip {
  path: Path;
  transform: GlMat3;
}

/** A copy of `key` that no later write to the caller's matrices reaches. */
export function keepKey(key: RetainedKey): RetainedKey {
  return {
    ...key,
    transform: key.transform.slice(),
    paintFrame: key.paintFrame?.slice(),
    colorMatrix: key.colorMatrix.slice(),
    viewMatrix: key.viewMatrix?.slice(),
    screenMatrix: key.screenMatrix?.slice(),
    clips: key.clips.map((c) => ({ path: c.path, transform: c.transform.slice() })),
    window: key.window && { ...key.window },
    // Copied whole, uniforms or none: a caller may swap the program on the Effect it keeps passing.
    effects: key.effects?.map((e) => (e.uniforms ? { ...e, uniforms: keepUniforms(e.uniforms) } : { ...e })),
  };
}

/** Capture the uniform values used for the draw. */
function keepUniforms(uniforms: Record<string, ShaderUniform>): Record<string, ShaderUniform> {
  const out: Record<string, ShaderUniform> = {};
  for (const [k, u] of Object.entries(uniforms)) {
    const value = typeof u === 'number' ? u : 'id' in u ? { id: u.id } : u.slice();
    setOwn(out, k, value);
  }
  return out;
}

export function sameKey(a: RetainedKey, b: RetainedKey): boolean {
  return a.children === b.children && (a.textRefill ?? 0) === (b.textRefill ?? 0) && a.alpha === b.alpha
    && sameFloats(a.transform, b.transform) && sameFloats(a.colorMatrix, b.colorMatrix)
    && sameMatrix(a.paintFrame, b.paintFrame)
    && sameMatrix(a.viewMatrix, b.viewMatrix) && sameMatrix(a.screenMatrix, b.screenMatrix)
    && sameClips(a.clips, b.clips) && a.isolate === b.isolate && sameEffects(a.effects, b.effects)
    && sameRect(a.window, b.window);
}

/**
 * How far `b`'s pixels sit from `a`'s, in CSS pixels, when the two differ
 * only by a translation of everything they were drawn under: the transform,
 * the view matrix and every clip moved by the same amount. `null` otherwise.
 * `[0, 0]` for keys that compare equal.
 */
export function keyShift(a: RetainedKey, b: RetainedKey): readonly [number, number] | null {
  if (a.children !== b.children || (a.textRefill ?? 0) !== (b.textRefill ?? 0)) return null;
  if (a.alpha !== b.alpha || a.isolate !== b.isolate) return null;
  if (!sameFloats(a.colorMatrix, b.colorMatrix) || !sameMatrix(a.screenMatrix, b.screenMatrix)) return null;
  if (!sameEffects(a.effects, b.effects) || a.clips.length !== b.clips.length || !sameRect(a.window, b.window)) return null;
  const shift = translationBetween(a.transform, b.transform);
  if (!shift) return null;
  const moved = (x: GlMat3 | undefined, y: GlMat3 | undefined): boolean => {
    if (x === undefined || y === undefined) return x === y;
    const s = translationBetween(x, y);
    return s !== null && near(s[0], shift[0]) && near(s[1], shift[1]);
  };
  if (!moved(a.paintFrame, b.paintFrame) || !moved(a.viewMatrix, b.viewMatrix)) return null;
  for (let i = 0; i < a.clips.length; i++) {
    if (a.clips[i].path !== b.clips[i].path || !moved(a.clips[i].transform, b.clips[i].transform)) return null;
  }
  return shift;
}

/** `b`'s translation less `a`'s, when nothing else about them differs. */
function translationBetween(a: GlMat3, b: GlMat3): [number, number] | null {
  for (const i of [0, 1, 2, 3, 4, 5, 8]) if (a[i] !== b[i]) return null;
  return [b[6] - a[6], b[7] - a[7]];
}

/** Translations composed through different matrices round differently, but never by a visible fraction of a pixel,
 *  however far the pan: the cap keeps a long pan's relative slack from passing a clip moved a pixel less. */
function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.min(NEAR_CAP, 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)));
}

/** CSS pixels; `WHOLE_PIXEL_SLACK` is the same in device pixels. */
const NEAR_CAP = 1e-4;

/** Effects compared by what they run, so a list rebuilt each frame with the
 *  same passes still matches. */
function sameEffects(a: readonly Effect[] | undefined, b: readonly Effect[] | undefined): boolean {
  if (a === b) return true;
  if ((a?.length ?? 0) !== (b?.length ?? 0)) return false;
  for (let i = 0; i < (a?.length ?? 0); i++) {
    const x = a![i], y = b![i];
    if (x.program.id !== y.program.id || x.reach !== y.reach || x.fills !== y.fills || x.screenAnchored !== y.screenAnchored) return false;
    if (!sameUniforms(x.uniforms, y.uniforms)) return false;
  }
  return true;
}

/** Compared in order: the uploader writes entries in order, so `u_w` and `u_w[0]` swapped leave a different slot 0. */
function sameUniforms(a: Record<string, ShaderUniform> | undefined, b: Record<string, ShaderUniform> | undefined): boolean {
  if (a === b) return true;
  const ea = Object.entries(a ?? {});
  const eb = Object.entries(b ?? {});
  return ea.length === eb.length && ea.every(([k, u], i) => eb[i]![0] === k && sameUniform(u, eb[i]![1]));
}

function sameUniform(a: ShaderUniform, b: ShaderUniform | undefined): boolean {
  if (typeof a === 'number' || b === undefined || typeof b === 'number') return a === b;
  if ('id' in a || 'id' in b) return 'id' in a && 'id' in b && a.id === b.id;
  return uniformArrayKind(a) === uniformArrayKind(b) && sameFloats(a, b);
}

function uniformArrayKind(value: ArrayLike<number>): string {
  if (value instanceof Int32Array) return "int";
  if (value instanceof Uint32Array) return "uint";
  return Array.isArray(value) ? "vector" : "matrix";
}

function sameMatrix(a: GlMat3 | undefined, b: GlMat3 | undefined): boolean {
  return a === undefined ? b === undefined : b !== undefined && sameFloats(a, b);
}

function sameRect(a: Rect | undefined, b: Rect | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function sameClips(a: readonly RetainedClip[], b: readonly RetainedClip[]): boolean {
  return sameList(a, b, (x, y) => x.path === y.path && sameFloats(x.transform, y.transform));
}

function sameFloats(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Stamps compared entry by entry. */
export function sameStamp(a: readonly unknown[], b: readonly unknown[]): boolean {
  return sameList(a, b, Object.is);
}

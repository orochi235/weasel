/**
 * Pages are upright. A page node and the page run hold a box and a place, never a rotation, a skew or a scale,
 * so where a page is drawn, clipped and picked is its pose's `x`, `y`, `width` and `height` alone. The scene
 * refuses a write that would turn page structure, and a load drops what a save turned, saying so.
 */
import { isPlainObject } from '@weasel-js/registry';
import { isPageDimension, pageSizeFault } from '../../pages/pages';
import type { RectPose } from '../types';
import { isPageStructure } from '../nodeState/nodeGates';

/** What in `pose` turns it, as a phrase ("a rotation"), or `null` for an upright one: a nonzero `rotation`, or a
 *  `transform` other than the identity. */
export function tiltOf(pose: unknown): string | null {
  if (typeof pose !== 'object' || pose === null) return null;
  const { rotation, transform } = pose as { rotation?: unknown; transform?: unknown };
  if (rotation !== undefined && rotation !== 0) return 'a rotation';
  if (transform === undefined) return null;
  const t = transform as readonly unknown[];
  const identity = Array.isArray(t) && t.length === 4 && t[0] === 1 && t[1] === 0 && t[2] === 0 && t[3] === 1;
  return identity ? null : 'a transform';
}

export function pagePoseFault(pose: unknown): string | null {
  const tilt = tiltOf(pose);
  return tilt === null ? pageSizeFault(pose) : `is upright; its pose cannot carry ${tilt}`;
}

/** Throw when `node`, page structure as it is or as `becomes` makes it, would hold the turned `pose`. `method`
 *  names the scene method in the message. */
export function refuseTiltedPage(
  method: string,
  id: string,
  pose: unknown,
  node: { readonly page?: unknown; readonly pageRun?: unknown },
): void {
  if (!isPageStructure(node)) return;
  const fault = pagePoseFault(pose);
  if (fault === null) return;
  const what = node.pageRun !== undefined ? 'the page run' : 'a page';
  throw new TypeError(`Scene.${method}: "${id}" is ${what}, which ${fault}`);
}

export function refusePageRunOrigin(method: string, info: unknown): void {
  if (info != null && (info as { origin?: unknown }).origin !== undefined) {
    throw new TypeError(`Scene.${method}: pageRun cannot carry an origin; the run's pose places the pages`);
  }
}

/** Drop the turn while retaining the box, including coordinates on class getters. */
export function uprightPose<TPose>(pose: TPose): TPose {
  if (tiltOf(pose) === null) return pose;
  const source = pose as TPose & RectPose;
  if (isPlainObject(source)) {
    const { rotation: _rotation, transform: _transform, ...rest } = source;
    return rest as TPose;
  }
  const { rotation: _rotation, transform: _transform, ...fields } = Object.getOwnPropertyDescriptors(source);
  const { x, y, width, height } = source;
  return Object.create(Object.getPrototypeOf(source), {
    ...fields,
    x: { value: x, enumerable: true, writable: true, configurable: true },
    y: { value: y, enumerable: true, writable: true, configurable: true },
    width: { value: width, enumerable: true, writable: true, configurable: true },
    height: { value: height, enumerable: true, writable: true, configurable: true },
    rotation: { value: undefined },
    transform: { value: undefined },
  }) as TPose;
}

/** Repair an invalid saved box using zero for each invalid dimension. */
export function sizedPagePose<TPose>(pose: TPose): TPose {
  const box = pose as TPose & Partial<RectPose> | null | undefined;
  return {
    ...box,
    x: box?.x ?? 0,
    y: box?.y ?? 0,
    width: isPageDimension(box?.width) ? box.width : 0,
    height: isPageDimension(box?.height) ? box.height : 0,
  } as TPose;
}

/** A page run is discovered among the roots. */
export function nestedPageRun(parent: string | null | undefined, pageRun: unknown): boolean {
  return parent != null && pageRun != null;
}

export function refuseNestedPageRun(method: string, id: string, parent: string | null, pageRun: unknown): void {
  if (nestedPageRun(parent, pageRun)) throw new TypeError(`Scene.${method}: page run "${id}" must be a root`);
}

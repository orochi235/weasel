import { expect } from 'vitest';
import {
  createScene, type OriginProjection, type PlaneMap, type SnapGesture, type SnapMods, type SnapOutcome,
  type SnapSource, type AnyScene, type LodDrawn,
} from '@weasel-js/core';
import type { ResizeAnchor } from '@weasel-js/routing';
import { createSnapSession2dForTests } from '@weasel-js/core/test-seams';
import type { Point, FramedRect as Bounds } from '@weasel-js/geom';

export const FREE: SnapMods = { suspend: false, constrain: false };

/** `a` is `b` to nine places, on both axes. */
export function expectNear(a: Point, b: Point): void {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
}

/** A node's pose, and what it is drawn with. */
export type Shape = Bounds & { rotation?: number; data?: object };

/** A scene of top-level rects, and their ids in order. */
export function sceneOf(shapes: readonly Shape[] = []): { scene: AnyScene; ids: string[] } {
  const scene = createScene<object, 'default', Bounds>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
  const ids = shapes.map(({ data, ...pose }) => scene.add({ kind: 'mark', layer: 'default', pose, data: data ?? {} }) as string);
  return { scene: scene as unknown as AnyScene, ids };
}

interface DriveOptions {
  sources: readonly SnapSource[];
  gesture?: SnapGesture;
  press?: Point;
  ids?: readonly string[];
  parent?: string;
  handle?: ResizeAnchor;
  /** Default: an empty scene. */
  scene?: AnyScene;
  /** The view's zoom. Default 1. */
  scale?: number;
  reachPx?: number;
  plane?: PlaneMap;
  originProjection?: OriginProjection<unknown>;
  /** Each node's snap anchors, in its box frame. */
  anchors?: (id: string) => readonly Point[] | null;
  /** What the view draws each node as. */
  lod?: LodDrawn;
}

/** A snap session over `opts.scene`, as a host without `<SceneCanvas>` runs one. */
export function drive(opts: DriveOptions) {
  const scale = opts.scale ?? 1;
  const session = createSnapSession2dForTests({
    scene: opts.scene ?? sceneOf().scene,
    view: { x: 0, y: 0, scale: { x: scale, y: scale } },
    sources: opts.sources,
    gesture: opts.gesture ?? 'point',
    press: opts.press ?? { x: 0, y: 0 },
    ...(opts.ids ? { ids: opts.ids } : {}),
    ...(opts.parent ? { parent: opts.parent } : {}),
    ...(opts.handle ? { handle: opts.handle } : {}),
    ...(opts.reachPx !== undefined ? { reachPx: opts.reachPx } : {}),
    ...(opts.plane ? { plane: opts.plane } : {}),
    ...(opts.originProjection ? { originProjection: opts.originProjection } : {}),
    ...(opts.anchors ? { anchors: opts.anchors } : {}),
    ...(opts.lod ? { lod: opts.lod } : {}),
  });
  return { session, at: (p: Point, mods: SnapMods = FREE): SnapOutcome => session.at(p, mods) };
}

/** A move dragged by `by`, from a press at the origin: the delta it settles
 *  on. With no `scene`, the subject is one unstroked rect at `box`; with a
 *  `scene` and no `ids`, the move has no subject. */
export function moveBy(opts: Omit<DriveOptions, 'gesture' | 'press'> & { box?: Bounds }) {
  const own = opts.scene ? null : sceneOf(opts.box ? [opts.box] : []);
  const ids = opts.ids ?? own?.ids;
  const d = drive({
    ...opts,
    gesture: 'move',
    scene: opts.scene ?? own!.scene,
    ...(ids ? { ids } : {}),
  });
  return { ...d, by: (dx: number, dy: number, mods?: SnapMods) => d.at({ x: dx, y: dy }, mods) };
}

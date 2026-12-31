/**
 * Split geometry and the seam a Split lens is divided at: its preview while a
 * drag is under way, the layer that claims a press on it from the lens canvas,
 * and `loupe.seam`, the drag that moves it.
 */
import { effectivePose, type LayerHit, type RenderLayer } from '@weasel-js/core';
import { clamp, type View, viewRectToScreen, viewWorldToScreen } from '@weasel-js/geom';
import type { LoupeRect } from '@weasel-js/loupe';
import { createEmitter } from '@weasel-js/registry';
import type { Action } from '@weasel-js/routing';
import type { LensActionApi } from './lensActionDefs';
import { boxContains, hitBoxesOf, type LensPressing, pressableLensBoxes } from './lensHitBoxes';
import { setLensOps, settingsOf } from './lensScene';
import type { LensScene, LensSettings } from './lensTypes';

/** How far either side of the seam a press takes it, in screen px. */
export const SEAM_GRAB = 4;
/** How near the left edge a split seam can go, as a fraction of the lens width. */
export const SEAM_MIN = 0.05;
/** How near the right edge a split seam can go, as a fraction of the lens width. */
export const SEAM_MAX = 0.95;
/** The lens canvas layer that claims a press on a seam; the drag routes as `affordance:layer:<id>`. */
export const SEAM_LAYER_ID = 'labkit-lens-seam';

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

const ALL_PRESSABLE: LensPressing = { rider: null, seams: true };

const clampSeam = (seam: number) => clamp(seam, SEAM_MIN, SEAM_MAX);

/** The interior's two halves, either side of `seam` (0 to 1 across it), and where the seam lands. */
export function splitRects(
  interior: LoupeRect,
  seam: number,
): { left: LoupeRect; right: LoupeRect; seamX: number } {
  const seamX = interior.x + Math.round(interior.width * seam);
  return {
    left: { x: interior.x, y: interior.y, width: seamX - interior.x, height: interior.height },
    right: {
      x: seamX,
      y: interior.y,
      width: interior.x + interior.width - seamX,
      height: interior.height,
    },
    seamX,
  };
}

/** Which renders a lens shows: the story as it is, the compared one, or both either side of the seam. */
export type LensSide = 'base' | 'compared';

/** The sides a lens shows: the story alone with no comparison, both in Split, else the compared one. */
export function lensSides<C>(settings: LensSettings<C>): readonly LensSide[] {
  if (settings.compare === null) return ['base'];
  return settings.view === 'split' ? ['base', 'compared'] : ['compared'];
}

/** Whether a lens shows a seam: it compares, in Split. */
export const showsSeam = <C>(settings: LensSettings<C>): boolean =>
  settings.compare !== null && settings.view === 'split';

/** Each seam a drag is moving, by lens, before the drag commits it. */
export interface SeamPreview {
  get(lensId: string): number | undefined;
  set(lensId: string, seam: number | undefined): void;
  subscribe(listener: () => void): () => void;
  /** Bumped on every change, for `useSyncExternalStore`. */
  version(): number;
}

/** An empty seam preview, which a seam drag writes to until it commits. */
export function createSeamPreview(): SeamPreview {
  const seams = new Map<string, number>();
  const changed = createEmitter();
  let version = 0;
  return {
    get: (lensId) => seams.get(lensId),
    set(lensId, seam) {
      if (Object.is(seams.get(lensId), seam)) return;
      if (seam === undefined) seams.delete(lensId);
      else seams.set(lensId, seam);
      version += 1;
      changed.emit();
    },
    subscribe: changed.subscribe,
    version: () => version,
  };
}

/** A lens's seam as it shows now: the drag's preview while one is under way, else its setting. */
export const seamOf = <C>(
  settings: LensSettings<C>,
  preview: SeamPreview | undefined,
  lensId: string,
) => preview?.get(lensId) ?? settings.seam;

/** The lens whose seam lies at the world point, measured on screen through `view` against the hit boxes the lens
 *  canvas draws: a press belongs to the topmost box under it, so a reticle or another lens over a seam keeps it. */
export function seamHit<C>(
  scene: LensScene<C>,
  preview: SeamPreview | undefined,
  wx: number,
  wy: number,
  view: View,
  pressing: LensPressing = ALL_PRESSABLE,
): { lensId: string } | null {
  const { x, y } = viewWorldToScreen(view, { x: wx, y: wy });
  const boxes = hitBoxesOf(scene, new Set(scene.getSelection()), view, preview);
  const top = [...pressableLensBoxes(scene, boxes, pressing)]
    .reverse()
    .find((box) => boxContains(box, x, y));
  if (top?.role !== 'lens-seam') return null;
  const lensId = scene.get(top.nodeId as never)?.data.lensId;
  return lensId === undefined ? null : { lensId };
}

/** The layer the lens canvas registers so a press on a seam reaches `loupe.seam` instead of the body's move. */
export function seamLayer<C>(
  scene: LensScene<C>,
  preview: SeamPreview,
  pressing: () => LensPressing = () => ALL_PRESSABLE,
): RenderLayer<unknown> {
  return {
    id: SEAM_LAYER_ID,
    label: 'Lens seams',
    draw: () => [],
    hitTest: (wx, wy, _data, view): LayerHit | null => {
      const hit = seamHit(scene, preview, wx, wy, view, pressing());
      return hit
        ? {
            initialScratch: hit,
            strength: 'exclusive',
            claimedKinds: ['pointer'],
            cursor: 'ew-resize',
          }
        : null;
    },
  };
}

/**
 * `loupe.seam`: a drag on a Split lens's seam. It previews through `preview`
 * and writes nothing until release, which commits one data op. `view` is the
 * camera the lens canvas is drawn through: the seam runs left to right on
 * screen, which a mirrored camera makes right to left in the scene.
 */
export function seamAction<C>(
  api: Pick<LensActionApi<C>, 'scene' | 'apply'>,
  preview: SeamPreview = createSeamPreview(),
  view: () => View = () => IDENTITY,
): Action {
  const { scene } = api;
  return {
    id: 'loupe.seam',
    label: 'Move the split seam',
    group: 'loupe',
    defaultBinding: [
      {
        spec: { kind: 'drag', target: `affordance:layer:${SEAM_LAYER_ID}` },
        opts: { id: 'loupe.seam.drag' },
      },
    ],
    activeCursor: 'ew-resize',
    invoker: {
      timing: 'ongoing',
      start(ctx) {
        const lensId = (ctx.drag?.affordance?.payload as { lensId?: string } | undefined)?.lensId;
        const body = lensId === undefined ? undefined : scene.get(`${lensId}:body` as never);
        if (lensId === undefined || !body) return {};
        const settings = settingsOf(scene, lensId);
        if (!settings) return {};
        const pose = effectivePose(scene, body);
        const initial = seamOf(settings, preview, lensId);
        const press = ctx.drag?.start ?? ctx.world;
        const at = (p: { x: number; y: number }) => {
          const camera = view();
          const dx = viewWorldToScreen(camera, p).x - viewWorldToScreen(camera, press).x;
          return clampSeam(initial + dx / (viewRectToScreen(camera, pose).width || 1));
        };
        return {
          kind: 'seam',
          onMove: (move) => preview.set(lensId, at(move.world)),
          onEnd(end, reason) {
            const seam = at(end.world);
            preview.set(lensId, undefined);
            if (reason === 'commit') api.apply(setLensOps(scene, lensId, { seam }));
          },
        };
      },
    },
  };
}

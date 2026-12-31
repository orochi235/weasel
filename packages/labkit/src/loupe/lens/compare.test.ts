import type { InvocationCtx } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { describe, expect, it } from 'vitest';
import { requireValue } from '../../testing/require';
import {
  createSeamPreview,
  lensSides,
  SEAM_GRAB,
  SEAM_LAYER_ID,
  seamAction,
  seamHit,
  splitRects,
} from './compare';
import { lensApiFixture } from './lensApi.fixture';
import { hitBoxesOf } from './lensHitBoxes';
import { addLensOps, setLensOps, settingsOf } from './lensScene';
import { BODY_SIZE, LENS_DEFAULTS } from './lensTypes';

/** A fixture with one split lens comparing against 'b', its body centered at (300, 200). */
function splitLens() {
  const api = lensApiFixture();
  const applied: (readonly Op[])[] = [];
  const apply = api.apply;
  api.apply = (ops) => {
    applied.push(ops);
    apply(ops);
  };
  const lensId = api.add() as string;
  api.apply(setLensOps(api.scene, lensId, { compare: 'b', view: 'split' }));
  applied.length = 0;
  return { api, lensId, applied };
}

const zoom = (k: number) => ({ x: 0, y: 0, scale: { x: k, y: k } });
const ONE = zoom(1);

const LEFT = 300 - BODY_SIZE / 2;
const TOP = 200 - BODY_SIZE / 2;

const ctxAt = (x: number, lensId?: string) =>
  ({
    world: { x, y: 200 },
    modifiers: {},
    deps: {},
    drag: {
      start: { x, y: 200 },
      current: { x, y: 200 },
      delta: { x: 0, y: 0 },
      ...(lensId ? { affordance: { kind: `layer:${SEAM_LAYER_ID}`, payload: { lensId } } } : {}),
    },
  }) as unknown as InvocationCtx;

describe('splitRects', () => {
  it('splits the interior at the seam', () => {
    expect(splitRects({ x: 0, y: 0, width: 100, height: 50 }, 0.3).seamX).toBe(30);
  });

  it('gives the left rect everything before the seam and the right everything after', () => {
    const { left, right, seamX } = splitRects({ x: 10, y: 5, width: 100, height: 50 }, 0.25);
    expect(seamX).toBe(35);
    expect(left).toEqual({ x: 10, y: 5, width: 25, height: 50 });
    expect(right).toEqual({ x: 35, y: 5, width: 75, height: 50 });
  });
});

describe('lensSides', () => {
  it('shows only the story with no comparison, whatever the view', () => {
    expect(lensSides({ ...LENS_DEFAULTS, view: 'split' })).toEqual(['base']);
  });

  it('shows only the compared render in Swap, and both in Split', () => {
    expect(lensSides({ ...LENS_DEFAULTS, compare: 'b', view: 'swap' })).toEqual(['compared']);
    expect(lensSides({ ...LENS_DEFAULTS, compare: 'b', view: 'split' })).toEqual([
      'base',
      'compared',
    ]);
  });
});

describe('the seam', () => {
  it('gets a hit box of its own, SEAM_GRAB either side of it, above a split body', () => {
    const { api } = splitLens();
    const boxes = hitBoxesOf(api.scene, new Set());
    const seam = boxes.find((b) => b.role === 'lens-seam');
    expect(seam).toEqual({
      nodeId: 'l0:body',
      role: 'lens-seam',
      rect: {
        x: LEFT + BODY_SIZE / 2 - SEAM_GRAB,
        y: TOP,
        width: 2 * SEAM_GRAB,
        height: BODY_SIZE,
      },
      round: false,
      clip: { x: LEFT, y: TOP, width: BODY_SIZE, height: BODY_SIZE },
    });
    expect(boxes.indexOf(requireValue(seam))).toBeGreaterThan(
      boxes.findIndex((b) => b.role === 'lens-body'),
    );
  });

  it('takes no press at a corner of its strip outside a round lens, near the lens’s edge', () => {
    const { api, lensId } = splitLens();
    api.apply(setLensOps(api.scene, lensId, { seam: 0.1 }));
    const strip = requireValue(
      hitBoxesOf(api.scene, new Set()).find((b) => b.role === 'lens-seam'),
    ).rect;
    // The strip is as tall as the circle at its inner edge; its outer top corner lies outside the circle.
    expect(seamHit(api.scene, undefined, strip.x + 0.5, strip.y + 0.5, ONE)).toBeNull();
    const middle = strip.x + strip.width / 2;
    expect(seamHit(api.scene, undefined, middle, 200, ONE)).toEqual({ lensId });
  });

  it('has no hit box while the lens shows Swap', () => {
    const { api, lensId } = splitLens();
    api.apply(setLensOps(api.scene, lensId, { view: 'swap' }));
    expect(hitBoxesOf(api.scene, new Set()).some((b) => b.role === 'lens-seam')).toBe(false);
  });

  it('is claimed by the seam layer within SEAM_GRAB of it, and nowhere else on the body', () => {
    const { api, lensId } = splitLens();
    const preview = createSeamPreview();
    const seamX = LEFT + BODY_SIZE / 2;
    expect(seamHit(api.scene, preview, seamX + SEAM_GRAB - 1, 200, ONE)).toEqual({ lensId });
    expect(seamHit(api.scene, preview, seamX + SEAM_GRAB + 2, 200, ONE)).toBeNull();
    // At 2× a grab of SEAM_GRAB screen px is half as many world px.
    expect(seamHit(api.scene, preview, seamX + SEAM_GRAB - 1, 200, zoom(2))).toBeNull();
  });

  it('is claimed where its hit box is drawn, at any zoom', () => {
    const { api, lensId } = splitLens();
    api.apply(setLensOps(api.scene, lensId, { seam: 0.33 }));
    const view = zoom(20);
    const box = requireValue(
      hitBoxesOf(api.scene, new Set(), view).find((b) => b.role === 'lens-seam'),
    ).rect;
    const drawn = (box.x + box.width / 2) / 20;
    const near = (SEAM_GRAB - 0.5) / 20;
    expect(seamHit(api.scene, undefined, drawn - near, 200, view)).toEqual({ lensId });
    expect(seamHit(api.scene, undefined, drawn + near, 200, view)).toEqual({ lensId });
  });

  it('belongs to the lens on top: a press on lens B over A’s seam is B’s', () => {
    const { api, lensId } = splitLens();
    const preview = createSeamPreview();
    const seamX = LEFT + BODY_SIZE / 2;
    // B, added later, paints over A, covering the lower half of A's seam.
    api.apply(
      addLensOps(api.scene, 'b', {
        body: { x: seamX + 20, y: 200 + BODY_SIZE / 2 },
        reticle: { x: 50, y: 50 },
      }),
    );
    expect(seamHit(api.scene, preview, seamX, 250, ONE)).toBeNull();
    expect(seamHit(api.scene, preview, seamX, 150, ONE)).toEqual({ lensId });
  });

  it('is claimed nowhere while the lens draws no divider, as with no sources', () => {
    const { api } = splitLens();
    const undrawn = { rider: null, seams: false };
    expect(seamHit(api.scene, undefined, 300, 200, ONE, undrawn)).toBeNull();
  });

  it('gives a press on a reticle over the seam to the reticle, not the seam', () => {
    const api = lensApiFixture();
    const lensId = api.add({ x: 300, y: 150 }) as string;
    api.apply(setLensOps(api.scene, lensId, { compare: 'b', view: 'split' }));
    expect(seamHit(api.scene, undefined, 300, 150, ONE)).toBeNull();
    expect(seamHit(api.scene, undefined, 300, 240, ONE)).toEqual({ lensId });
  });

  it('stops at a round lens’s rim, where the seam is clipped away', () => {
    const { api, lensId } = splitLens();
    api.apply(setLensOps(api.scene, lensId, { seam: 0.1 }));
    const seamX = LEFT + Math.round(BODY_SIZE * 0.1);
    const box = requireValue(
      hitBoxesOf(api.scene, new Set()).find((b) => b.role === 'lens-seam'),
    ).rect;
    expect(box.y).toBeGreaterThan(TOP + 10);
    expect(box.y + box.height).toBeLessThan(TOP + BODY_SIZE - 10);
    expect(seamHit(api.scene, undefined, seamX, TOP + 5, ONE)).toBeNull();
    expect(seamHit(api.scene, undefined, seamX, 200, ONE)).toEqual({ lensId });
  });

  it('spans a square lens’s full height wherever the seam is', () => {
    const { api, lensId } = splitLens();
    api.apply(setLensOps(api.scene, lensId, { seam: 0.1, shape: 'square' }));
    const box = requireValue(
      hitBoxesOf(api.scene, new Set()).find((b) => b.role === 'lens-seam'),
    ).rect;
    expect(box).toMatchObject({ y: TOP, height: BODY_SIZE });
  });

  it('previews a drag without writing to the scene, and commits one data op on release', () => {
    const { api, lensId, applied } = splitLens();
    const preview = createSeamPreview();
    const action = seamAction(api, preview);
    expect(action.id).toBe('loupe.seam');
    expect(action.defaultBinding).toEqual([
      {
        spec: { kind: 'drag', target: `affordance:layer:${SEAM_LAYER_ID}` },
        opts: { id: 'loupe.seam.drag' },
      },
    ]);
    if (action.invoker?.timing !== 'ongoing') throw new Error('the seam is a drag');
    const handle = action.invoker.start(ctxAt(LEFT + BODY_SIZE / 2 + 3, lensId));
    handle.onMove?.(ctxAt(LEFT + BODY_SIZE * 0.75 + 3));
    expect(preview.get(lensId)).toBeCloseTo(0.75);
    expect(settingsOf(api.scene, lensId)?.seam).toBe(0.5);
    expect(applied).toEqual([]);
    handle.onEnd?.(ctxAt(LEFT + BODY_SIZE * 0.8 + 3), 'commit');
    expect(applied).toHaveLength(1);
    expect(applied[0]).toHaveLength(1);
    expect(applied[0]?.[0]?.name).toBe('setData');
    expect(settingsOf(api.scene, lensId)?.seam).toBeCloseTo(0.8);
    expect(preview.get(lensId)).toBeUndefined();
  });

  it('follows the pointer across a mirrored camera, whose world runs right to left', () => {
    const { api, lensId } = splitLens();
    const preview = createSeamPreview();
    const mirrored = { x: 0, y: 0, scale: { x: -2, y: 2 } };
    const action = seamAction(api, preview, () => mirrored);
    if (action.invoker?.timing !== 'ongoing') throw new Error('the seam is a drag');
    const handle = action.invoker.start(ctxAt(300, lensId));
    // A quarter of the lens leftward in the scene is a quarter rightward on screen.
    handle.onMove?.(ctxAt(300 - BODY_SIZE / 4));
    expect(preview.get(lensId)).toBeCloseTo(0.75);
  });

  it('clamps the seam to [0.05, 0.95]', () => {
    const { api, lensId } = splitLens();
    const preview = createSeamPreview();
    const action = seamAction(api, preview);
    if (action.invoker?.timing !== 'ongoing') throw new Error('the seam is a drag');
    const handle = action.invoker.start(ctxAt(LEFT + BODY_SIZE / 2, lensId));
    handle.onMove?.(ctxAt(LEFT - 50));
    expect(preview.get(lensId)).toBe(0.05);
    handle.onMove?.(ctxAt(LEFT + BODY_SIZE + 50));
    expect(preview.get(lensId)).toBe(0.95);
  });

  it('leaves the scene alone when the drag is canceled', () => {
    const { api, lensId, applied } = splitLens();
    const preview = createSeamPreview();
    const action = seamAction(api, preview);
    if (action.invoker?.timing !== 'ongoing') throw new Error('the seam is a drag');
    const handle = action.invoker.start(ctxAt(LEFT + BODY_SIZE / 2, lensId));
    handle.onMove?.(ctxAt(LEFT + 20));
    handle.onEnd?.(ctxAt(LEFT + 20), 'cancel');
    expect(applied).toEqual([]);
    expect(preview.get(lensId)).toBeUndefined();
    expect(settingsOf(api.scene, lensId)?.seam).toBe(0.5);
  });
});

describe('createSeamPreview', () => {
  it('notifies nobody for a write of the seam it holds', () => {
    const preview = createSeamPreview();
    let calls = 0;
    preview.subscribe(() => {
      calls++;
    });
    preview.set('a', 0.25);
    preview.set('a', 0.25);
    preview.set('b', undefined);
    expect(calls).toBe(1);
    expect(preview.version()).toBe(1);
  });
});

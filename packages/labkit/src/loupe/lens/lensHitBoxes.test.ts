import { sceneToAdapter } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import type { Op } from '@weasel-js/history';
import { beforeEach, describe, expect, it } from 'vitest';
import { SEAM_MAX, SEAM_MIN } from './compare';
import { boxContains, HANDLE_SLOP, hitBoxesOf, lensStack } from './lensHitBoxes';
import { addLensOps, createLensScene, setAimOps, setLensOps } from './lensScene';
import { BODY_SIZE, type LensScene } from './lensTypes';

let scene: LensScene<string>;
const apply = (ops: Op[]) => sceneToAdapter(scene).applyOps(ops, 'test');

beforeEach(() => {
  scene = createLensScene<string>();
  apply(addLensOps(scene, 'a', { body: { x: 300, y: 200 }, reticle: { x: 100, y: 100 } }));
});

describe('hitBoxesOf', () => {
  it('gives the body a box at its pose, the reticle one over the patch it aims at, and the leader none', () => {
    const boxes = hitBoxesOf(scene, new Set());
    expect(boxes.map((b) => b.role)).toEqual(['lens-body', 'lens-reticle']);
    expect(boxes[0]).toEqual({
      nodeId: 'a:body',
      role: 'lens-body',
      rect: { x: 300 - BODY_SIZE / 2, y: 200 - BODY_SIZE / 2, width: BODY_SIZE, height: BODY_SIZE },
      round: true,
    });
    const patch = BODY_SIZE / 4;
    expect(boxes[1]).toEqual({
      nodeId: 'a:reticle',
      role: 'lens-reticle',
      rect: { x: 100 - patch / 2, y: 100 - patch / 2, width: patch, height: patch },
      round: true,
    });
  });

  it('places boxes through the attachment’s view: a pane camera at 2× doubles the rects', () => {
    const view = { x: 10, y: 20, scale: { x: 2, y: 2 } };
    expect(hitBoxesOf(scene, new Set(), view)[0]?.rect).toEqual({
      x: (300 - BODY_SIZE / 2 - 10) * 2,
      y: (200 - BODY_SIZE / 2 - 20) * 2,
      width: BODY_SIZE * 2,
      height: BODY_SIZE * 2,
    });
  });

  it('grows a selected body’s box by the handle slop', () => {
    expect(HANDLE_SLOP).toBe(12);
    const body = hitBoxesOf(scene, new Set(['a:body']))[0];
    expect(body?.rect.width).toBe(BODY_SIZE + 24);
    expect(body?.rect.x).toBe(300 - BODY_SIZE / 2 - 12);
    expect(hitBoxesOf(scene, new Set(['a:reticle']))[1]?.rect.width).toBe(BODY_SIZE / 4);
  });

  it('squares a selected round body’s box, so the handles on its corners stay reachable', () => {
    expect(hitBoxesOf(scene, new Set())[0]?.round).toBe(true);
    expect(hitBoxesOf(scene, new Set(['a:body']))[0]?.round).toBe(false);
  });

  it('marks a square lens’s body and reticle boxes as not round', () => {
    scene = createLensScene<string>();
    apply(
      addLensOps(
        scene,
        'b',
        { body: { x: 0, y: 0 }, reticle: { x: 0, y: 0 } },
        { shape: 'square' },
      ),
    );
    expect(hitBoxesOf(scene, new Set()).map((b) => b.round)).toEqual([false, false]);
  });

  it('gives a Follow reticle no box, since it sits under the pointer', () => {
    apply(setAimOps(scene, 'a', 'follow'));
    expect(hitBoxesOf(scene, new Set()).map((b) => b.role)).toEqual(['lens-body']);
  });
});

describe('lensStack', () => {
  it('puts each interior over its own body and seam, and under its reticle and every later lens', () => {
    apply(addLensOps(scene, 'b', { body: { x: 400, y: 200 }, reticle: { x: 100, y: 300 } }));
    apply(setLensOps(scene, 'a', { compare: 'x', view: 'split' }));
    const boxes = hitBoxesOf(scene, new Set());
    const stack = lensStack(boxes);
    const order = boxes.flatMap((b) => [
      { name: `${b.nodeId} ${b.role}`, z: stack.box(b) },
      ...(b.role === 'lens-body' ? [{ name: `${b.nodeId} interior`, z: stack.interior(b) }] : []),
    ]);
    expect(order.sort((p, q) => p.z - q.z).map((o) => o.name)).toEqual([
      'a:body lens-body',
      'a:body lens-seam',
      'a:body interior',
      'a:reticle lens-reticle',
      'b:body lens-body',
      'b:body interior',
      'b:reticle lens-reticle',
    ]);
  });
});

it.each([SEAM_MIN, SEAM_MAX])('keeps a narrow square seam at %s inside its body', (seam) => {
  apply(setLensOps(scene, 'a', { shape: 'square', compare: 'x', view: 'split', seam }));
  apply([
    coreOps.setPose({
      id: 'a:body',
      from: scene.get('a:body' as never)?.pose,
      to: { x: 20, y: 30, width: 40, height: 40 },
      label: 'Resize',
    }),
  ]);
  for (const selected of [new Set<string>(), new Set(['a:body'])]) {
    const strip = hitBoxesOf(scene, selected).find((box) => box.role === 'lens-seam');
    expect(strip).toBeDefined();
    if (!strip) continue;
    expect(boxContains(strip, 19, 50)).toBe(false);
    expect(boxContains(strip, 61, 50)).toBe(false);
    expect(boxContains(strip, 20 + 40 * seam, 50)).toBe(true);
  }
});

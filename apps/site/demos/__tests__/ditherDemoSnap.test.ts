import { describe, expect, it } from 'vitest';
import { OUTPUT_GRID_KEY, buildSceneViewCommands, createScene, type RectPose } from '@weasel-js/core';
import {
  BARS, DOT_RULE, INITIAL_NODES, MODULE, outputGrid, snapGridFor,
  type DitherLayer, type DitherNodeData,
} from '../ditherDemoScene';

const whole = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
const MODULES = BARS.reduce((a, b) => a + b, 0);

function onDots(dpi: number) {
  return createScene<DitherNodeData, DitherLayer, RectPose>({
    systemLayers: [{ id: 'art' }, { id: 'marks' }],
    initial: INITIAL_NODES,
    quantize: DOT_RULE,
    doc: { [OUTPUT_GRID_KEY]: outputGrid(dpi) },
  });
}
const marks = (scene: ReturnType<typeof onDots>) => [...scene.nodes.values()].filter((n) => n.data.mark);

describe('the dither demo on the output grid', () => {
  for (const dpi of [180, 300]) {
    it(`stores the barcode at its modules times a whole-dot module, and each rule at whole dots, at ${dpi} dpi`, () => {
      const { pitch } = outputGrid(dpi);
      const scene = onDots(dpi);
      for (const n of marks(scene)) {
        expect(whole(n.pose.height / pitch)).toBe(true);
        expect(n.pose.height / pitch).toBeGreaterThanOrEqual(1 - 1e-9);
        if (n.data.mark === 'barcode') {
          expect(n.pose.width / pitch).toBeCloseTo(MODULES * Math.max(1, Math.round(MODULE / pitch)), 9);
        } else {
          expect(whole(n.pose.width / pitch)).toBe(true);
        }
      }
    });
  }

  it('draws every mark with its corner on a dot, where its stored corner is not', () => {
    const scene = onDots(300);
    const { pitch } = outputGrid(300);
    const drawn = new Map<string, RectPose>();
    buildSceneViewCommands(scene, { x: 0, y: 0, scale: { x: 1, y: 1 } }, (node, pose) => {
      drawn.set(node.id, pose);
      return [];
    });
    for (const n of marks(scene)) {
      const at = drawn.get(n.id)!;
      expect(whole(at.x / pitch) && whole(at.y / pitch)).toBe(true);
    }
    expect(marks(scene).some((n) => !whole(n.pose.x / pitch))).toBe(true);
  });

  it('re-snaps the barcode when the grid changes, and one undo puts it back', () => {
    const scene = onDots(180);
    const barcode = marks(scene).find((n) => n.data.mark === 'barcode')!;
    const at180 = barcode.pose.width;
    scene.doc.set(OUTPUT_GRID_KEY, outputGrid(300));
    expect(scene.get(barcode.id)!.pose.width / (72 / 300)).toBeCloseTo(MODULES * 2, 9);
    scene.undo();
    expect(scene.get(barcode.id)!.pose.width).toBe(at180);
  });

  it('brings every mark back to its 180 dpi size after a visit to the screen grid', () => {
    const scene = onDots(180);
    const at180 = new Map(marks(scene).map((n) => [n.id, { ...n.pose }]));
    for (const grid of ['screen', 300, 'screen', 180] as const) scene.doc.set(OUTPUT_GRID_KEY, snapGridFor(grid));
    for (const n of marks(scene)) {
      expect(n.pose.width).toBeCloseTo(at180.get(n.id)!.width, 9);
      expect(n.pose.height).toBeCloseTo(at180.get(n.id)!.height, 9);
    }
  });

  const poses = (scene: ReturnType<typeof onDots>) => new Map(marks(scene).map((n) => [n.id, n.pose]));

  it('snaps every mark from the size it was given, whichever grid it was on before', () => {
    const scene = onDots(180);
    const at180 = poses(scene);
    scene.doc.set(OUTPUT_GRID_KEY, outputGrid(300));
    expect(poses(scene)).toEqual(poses(onDots(300)));
    const rule = marks(scene).find((n) => n.id === 'rule-b')!;
    expect(rule.pose.height / outputGrid(300).pitch).toBeCloseTo(1, 9);
    scene.doc.set(OUTPUT_GRID_KEY, outputGrid(180));
    expect(poses(scene)).toEqual(at180);
  });

  it('takes a resize after a grid change as the size given, and one undo puts back the pose and what it was given', () => {
    const scene = onDots(180);
    scene.doc.set(OUTPUT_GRID_KEY, outputGrid(300));
    const id = marks(scene).find((n) => n.id === 'rule-a')!.id;
    const before = { pose: scene.get(id)!.pose, data: scene.get(id)!.data };
    scene.setPose(id, { ...before.pose, height: 1.3 });
    const resized = scene.get(id)!;
    expect(resized.pose.height).toBeCloseTo(1.2, 9);
    scene.doc.set(OUTPUT_GRID_KEY, outputGrid(180));
    expect(scene.get(id)!.pose.height).toBeCloseTo(1.2, 9);
    scene.undo();
    scene.undo();
    expect({ pose: scene.get(id)!.pose, data: scene.get(id)!.data }).toEqual(before);
  });
});

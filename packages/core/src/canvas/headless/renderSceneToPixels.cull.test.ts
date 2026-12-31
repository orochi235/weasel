import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScene } from 'core/scene/scene';
import { blur, type DrawCommand } from '@weasel-js/renderer';
import { translate } from '@weasel-js/geom';
import { planPixelRender } from './renderSceneToPixels';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { __withoutSubtreeCullForTest } from '../reach/sceneVisibility';
import { registerNodeShape } from '../shapeTrait/NodeShape';
import { reachTreeBuildCount } from '../reach/reachTree';

type Pose = { x: number; y: number; width: number; height: number };
type Data = Record<string, unknown>;

const PAGE = { width: 100, height: 100 };
const FILL = { paint: { kind: 'solid', color: '#336699' } };
const INK = { kind: 'solid', color: '#000000' };

const sceneOf = () => createScene<Data, 'main', Pose>({ systemLayers: [{ id: 'main' }] });

/** Ten pages side by side, `perPage` filled rects on each, in a group a page. */
function tenPages(perPage: number) {
  const scene = sceneOf();
  for (let page = 0; page < 10; page++) {
    const x = page * 200;
    const parent = scene.add({ kind: 'group', layer: 'main', pose: { x, y: 0, ...PAGE }, data: {} });
    for (let i = 0; i < perPage; i++) {
      scene.add({
        kind: 'mark', layer: 'main', parent,
        pose: { x: x + 5 + (i % 10) * 9, y: 5 + Math.floor(i / 10) * 9, width: 6, height: 6 }, data: { shape: 'rect', fill: FILL },
      });
    }
  }
  return scene;
}

function leaves(commands: readonly DrawCommand[]): DrawCommand[] {
  return commands.flatMap((c) => (c.kind === 'group' ? leaves(c.children) : [c]));
}

const plan = (scene: ReturnType<typeof sceneOf>, extra: object = {}) =>
  planPixelRender({ scene, sourceRect: { x: 0, y: 0, ...PAGE }, scale: { x: 1, y: 1 }, ...extra });

/** Draws one mark at `pose` beside the page, and what of it the page's plan holds. */
function beside(pose: Pose, data: Data, extra: object = {}): number {
  const scene = sceneOf();
  scene.add({ kind: 'mark', layer: 'main', pose, data });
  return leaves(plan(scene, extra).commands).length;
}

const off: (() => void)[] = [];
afterEach(() => { off.splice(0).forEach((f) => f()); });

describe('planPixelRender culls to its source rect', () => {
  it('holds one page of a ten-page document', () => {
    const scene = tenPages(90);
    expect(leaves(plan(scene).commands)).toHaveLength(90);
    // Pruned by the index, which the second plan builds, or walked whole: the same commands.
    expect(leaves(plan(scene).commands)).toEqual(leaves(__withoutSubtreeCullForTest(() => plan(scene).commands)));
  });

  it('builds no index for a scene drawn once, and one for a scene drawn again', () => {
    const scene = tenPages(90);
    const before = reachTreeBuildCount();
    plan(scene);
    expect(reachTreeBuildCount()).toBe(before);
    plan(scene);
    plan(scene);
    expect(reachTreeBuildCount()).toBe(before + 1);
  });

  it('does not paint a node off the page', () => {
    const paint = vi.fn(() => []);
    off.push(registerNodeShape({ id: 't:far', matches: (n) => (n.data as Data)?.far === true, paint, bounds: (_n, p) => p as Pose }));
    expect(beside({ x: 300, y: 0, width: 10, height: 10 }, { far: true })).toBe(0);
    expect(paint).not.toHaveBeenCalled();
  });

  it('drops what a replacement drawOne paints off the page, and skips painting by its paintBounds', () => {
    const drawOne = vi.fn(((...a: Parameters<typeof defaultDrawOne>) => defaultDrawOne(...a)) as typeof defaultDrawOne);
    const far = { x: 300, y: 0, width: 10, height: 10 };
    expect(beside(far, { shape: 'rect', fill: FILL }, { drawOne })).toBe(0);
    expect(drawOne).toHaveBeenCalledTimes(1);
    drawOne.mockClear();
    expect(beside(far, { shape: 'rect', fill: FILL }, { drawOne, paintBounds: (_n: unknown, p: Pose) => p })).toBe(0);
    expect(drawOne).not.toHaveBeenCalled();
  });

  it('keeps a stroke that reaches in from outside', () => {
    const at = (x: number) => beside({ x, y: 10, width: 10, height: 10 }, { shape: 'rect', stroke: { paint: INK, width: 8 } });
    expect(at(103)).toBe(1);
    // Past the spike its miter limit allows.
    expect(at(160)).toBe(0);
  });

  it('keeps an effect that reaches in, measured in output pixels', () => {
    off.push(registerNodeShape({
      id: 't:shadowed', matches: (n) => (n.data as Data)?.shadowed === true,
      paint: (_n, p) => {
        const { x, y, width, height } = p as Pose;
        return [{ kind: 'group', effects: blur({ radius: 3 }), children: [{ kind: 'path', path: { kind: 'rect', x, y, width, height }, fill: FILL } as DrawCommand] }];
      },
    }));
    const at = (x: number, scale: number) => beside({ x, y: 10, width: 10, height: 10 }, { shadowed: true }, { scale: { x: scale, y: scale } });
    expect(at(104, 1)).toBe(1);
    expect(at(140, 1)).toBe(0);
    // The same four units are thirty-two output pixels, past the six the blur reaches.
    expect(at(104, 8)).toBe(0);
  });

  it('keeps a child drawn outside its container, and a copy drawn on the page of one that is not', () => {
    const scene = sceneOf();
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 500, y: 0, width: 10, height: 10 }, data: {} });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: -490, y: 10, width: 5, height: 5 }, data: { shape: 'rect', fill: FILL } });
    const copier = scene.add({ kind: 'group', layer: 'main', pose: { x: 500, y: 50, width: 10, height: 10 }, data: {}, copiesFromPose: () => [translate(-480, 0)] });
    scene.add({ kind: 'mark', layer: 'main', parent: copier, pose: { x: 0, y: 0, width: 5, height: 5 }, data: { shape: 'rect', fill: FILL } });
    // The copier's child as authored is dropped; its copy is kept.
    expect(leaves(plan(scene).commands).length).toBeGreaterThanOrEqual(2);
  });

  it('culls to the whole rect where the output rounds down, under a flip and a pixel ratio', () => {
    const at = (x: number, extra: object) => beside({ x, y: 1, width: 2, height: 2 }, { shape: 'rect', fill: FILL }, extra);
    // 120.48 px rounds to 120, short of a mark a PDF page draws whole.
    const rect = { x: 0, y: 0, width: 160.64, height: 10 };
    expect(at(158, { sourceRect: rect, scale: { x: 0.75, y: 0.75 } })).toBe(1);
    expect(at(90, { scale: { x: -2, y: 2 } })).toBe(1);
    expect(at(90, { scale: { x: 2, y: 2 }, pixelRatio: 2 })).toBe(1);
    expect(at(130, { scale: { x: 2, y: 2 }, pixelRatio: 2 })).toBe(0);
  });
});

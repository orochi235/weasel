import { beforeEach, describe, expect, it } from 'vitest';
import { loadFontOutlines, registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { mat3, rotateAboutPoint, translate, type Path, type Rect, type View } from '@weasel-js/geom';
import { textCommandFromRuns, type DrawCommand } from '@weasel-js/renderer';
import { AUTO_POSE_DESCRIPTOR as descriptor } from 'core/geometry/autoPoseDescriptor';
import { rectRegion } from 'core/geometry/regionHit';
import { createScene } from 'core/scene/scene';
import type { AnyScene } from 'core/scene/anyScene';
import type { RectPose } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { pointPick, regionPick } from '../pickIndex/pickIndexFixture';
import { createLodState } from '../lod/lodState';
import { rungsNow } from '../lod/rungsNow';
import { overChildren } from '../sceneSlot/overChildren';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { pickWalk, scenePickSource, type PickQuery } from './pickWalk';

const INK = { paint: { kind: 'solid', color: '#000' } } as const;
const filled = (path: Path): DrawCommand => ({ kind: 'path', path, fill: INK });
const rect = (x: number, y: number, width: number, height = width): Path & Rect => ({ kind: 'rect', x, y, width, height });
const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

let scene: AnyScene;
beforeEach(() => {
  scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] }) as unknown as AnyScene;
});

const add = (id: string, pose: RectPose, more: object = {}) =>
  scene.add({ id: id as NodeId, kind: 'mark', layer: 'main', pose, data: { shape: 'rect', fill: INK }, ...more } as never);

/** Nodes far from every press, so the index is worth asking. */
const pad = () => { for (let k = 0; k < 20; k++) add(`pad${k}`, { x: 5000 + 20 * k, y: 0, width: 10, height: 10 }); };

/** What `q` picks, by a walk of every node and by the index, after a frame painted `over` over each container's children. */
function picked(q: PickQuery<unknown>, over: Record<string, DrawCommand[]>, view = VIEW): string[] {
  const lod = createLodState();
  buildSceneViewCommands(scene, view, ((n: { id: string }, pose: unknown, v: View) => [
    ...defaultDrawOne(n as never, pose, v), ...(over[n.id] ? [overChildren(over[n.id]!)] : []),
  ]) as never, undefined, undefined, undefined, undefined, undefined, 1, view, { state: lod });
  const walked = pickWalk(scenePickSource(scene, { camera: view, lod }), q);
  for (let i = 0; i < 3; i++) expect(pickWalk(scenePickSource(scene, { camera: view, lod, index: { descriptor } }), q)).toEqual(walked);
  return walked;
}
const at = (x: number, y: number, slop = 0, scale = 1) => pointPick(descriptor, x, y, { x: scale, y: scale }, slop);

describe('a press on what a container paints over its children', () => {
  it('hits the container where that paint lies outside its box', () => {
    add('g', { x: 0, y: 0, width: 40, height: 40 }, { kind: 'group', data: {} });
    add('c', { x: 0, y: 0, width: 40, height: 40 }, { parent: 'g' });
    pad();
    const over = { g: [filled(rect(0, -30, 20))] };
    expect(picked(at(10, -20), over)).toEqual(['g']);
    expect(picked(at(30, -20), over)).toEqual([]);
  });

  it('is told apart from the gap between two marks', () => {
    add('g', { x: 0, y: 0, width: 100, height: 100 }, { kind: 'group', data: {} });
    add('c', { x: 0, y: 0, width: 100, height: 100 }, { parent: 'g' });
    pad();
    const over = { g: [filled(rect(0, 0, 10)), filled(rect(90, 90, 10))] };
    expect(picked(at(5, 5), over)).toEqual(['c', 'g']);
    expect(picked(at(95, 95), over)).toEqual(['c', 'g']);
    expect(picked(at(50, 50), over)).toEqual(['g', 'c']);
  });

  it('lands on a stroke along its line, not inside it', () => {
    add('g', { x: 0, y: 0, width: 100, height: 100 }, { kind: 'group', data: {} });
    add('c', { x: 0, y: 0, width: 100, height: 100 }, { parent: 'g' });
    const over = { g: [{ kind: 'path', path: rect(20, 20, 60), stroke: { width: 6, paint: INK.paint } }] as DrawCommand[] };
    expect(picked(at(22, 50), over)).toEqual(['c', 'g']);
    expect(picked(at(50, 50), over)).toEqual(['g', 'c']);
  });

  it('measures a screen-sized stroke at the view it was drawn in', () => {
    const view: View = { x: 0, y: 0, scale: { x: 0.1, y: 0.1 } };
    add('g', { x: 0, y: 0, width: 100, height: 100 }, { kind: 'group', data: {} });
    pad();
    const over = { g: [{ kind: 'path', path: rect(200, 0, 100), stroke: { width: { px: 4 }, paint: INK.paint } }] as DrawCommand[] };
    expect(picked(at(185, 50, 0, 0.1), over, view)).toEqual(['g']);
    expect(picked(at(175, 50, 0, 0.1), over, view)).toEqual([]);
  });

  it('follows the transforms and clips it is drawn under', () => {
    add('g', { x: 0, y: 0, width: 10, height: 10 }, { kind: 'group', data: {} });
    const quarter = mat3.fromAffine(rotateAboutPoint(100, 100, Math.PI / 2));
    const over = { g: [{ kind: 'group', transform: quarter, clip: rect(100, 95, 20, 10), children: [filled(rect(100, 95, 100, 10))] }] as DrawCommand[] };
    expect(picked(at(100, 110), over)).toEqual(['g']);
    expect(picked(at(110, 100), over)).toEqual([]);
    expect(picked(at(100, 150), over)).toEqual([]);
  });

  it('is found where it is drawn on a turned container', () => {
    add('g', { x: 0, y: 0, width: 100, height: 20, rotation: Math.PI / 2 }, { kind: 'group', data: {} });
    pad();
    // The right end of the box, drawn at the foot of the turned one.
    const over = { g: [filled(rect(120, 0, 20))] };
    expect(picked(at(50, 80), over)).toEqual(['g']);
    expect(picked(at(130, 10), over)).toEqual([]);
  });

  it('misses a mark drawn at no alpha, and hits one beside it', () => {
    add('g', { x: 0, y: 0, width: 10, height: 10 }, { kind: 'group', data: {} });
    const over = { g: [{ kind: 'group', alpha: 0, children: [filled(rect(50, 0, 10))] }, filled(rect(80, 0, 10))] as DrawCommand[] };
    expect(picked(at(55, 5), over)).toEqual([]);
    expect(picked(at(85, 5), over)).toEqual(['g']);
  });

  it('is cut by the clip of a container above', () => {
    add('top', { x: 0, y: 0, width: 50, height: 50 }, { kind: 'group', data: {}, clipFromPose: (p: Rect) => rect(p.x, p.y, p.width, p.height) });
    add('g', { x: 0, y: 0, width: 10, height: 10 }, { kind: 'group', data: {}, parent: 'top' });
    const over = { g: [filled(rect(30, 30, 40))] };
    expect(picked(at(40, 40), over)).toEqual(['top', 'g']);
    expect(picked(at(60, 60), over)).toEqual([]);
  });

  it('reaches it in a copy a container above draws', () => {
    add('top', { x: 0, y: 0, width: 50, height: 50 }, { kind: 'group', data: {}, copiesFromPose: () => [translate(300, 0)] });
    add('g', { x: 0, y: 0, width: 10, height: 10 }, { kind: 'group', data: {}, parent: 'top' });
    pad();
    const over = { g: [filled(rect(100, 0, 10))] };
    expect(picked(at(405, 5), over)).toEqual(['g']);
  });

  it('leaves a locked container out of reach', () => {
    add('g', { x: 0, y: 0, width: 10, height: 10 }, { kind: 'group', data: {} });
    scene.setLocked('g' as NodeId, true);
    expect(picked(at(55, 5), { g: [filled(rect(50, 0, 10))] })).toEqual([]);
  });
});

describe('a region over what a container paints over its children', () => {
  const over = { g: [filled(rect(100, 0, 10))] };
  const area = (mode: 'intersect' | 'enclosed') => regionPick(rectRegion({ x: 95, y: -5, width: 20, height: 20 }), mode, descriptor, true);
  beforeEach(() => { add('g', { x: 0, y: 0, width: 40, height: 40 }, { kind: 'group', data: {} }); pad(); });

  it('takes the container where it meets the paint', () => expect(picked(area('intersect'), over)).toEqual(['g']));
  it('does not take it for holding that paint alone', () => expect(picked(area('enclosed'), over)).toEqual([]));
});

/** Every glyph half an em wide, so a label's box has a size. */
const FACE: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => '' };

const withFace = async () => {
  registerFontOutlines('sans-serif', {}, new ArrayBuffer(4), { parser: () => FACE });
  await loadFontOutlines('sans-serif');
};

describe('a label the kit lays over a group', () => {
  const LABEL = 'a long enough label';
  const frame = (drawOne: unknown = defaultDrawOne) => {
    const lod = createLodState();
    buildSceneViewCommands(scene, VIEW, drawOne as never, undefined, undefined, undefined, undefined, undefined, 1, VIEW, { state: lod });
    return lod;
  };
  const both = (lod: ReturnType<typeof frame>, x: number, y: number) => {
    const walked = pickWalk(scenePickSource(scene, { camera: VIEW, lod }), at(x, y));
    for (let i = 0; i < 3; i++) expect(pickWalk(scenePickSource(scene, { camera: VIEW, lod, index: { descriptor } }), at(x, y))).toEqual(walked);
    return walked;
  };
  beforeEach(async () => {
    await withFace();
    add('g', { x: 0, y: 0, width: 4, height: 4 }, { kind: 'group', data: { label: LABEL } });
    add('c', { x: 0, y: 0, width: 4, height: 4 }, { parent: 'g' });
    pad();
  });

  it('is boxed by the index, so the frame does not list it', () => {
    const lod = frame();
    expect(lod.paintedOver!('g')).toBeDefined();
    expect([...lod.overPaints!()]).toEqual([]);
    expect(both(lod, 30, 10)).toEqual(['g']);
  });

  it('is so turned with its group too', () => {
    scene.setPose('g' as NodeId, { x: 0, y: 0, width: 4, height: 4, rotation: Math.PI / 2 } as never);
    const lod = frame();
    expect([...lod.overPaints!()]).toEqual([]);
    expect(both(lod, -6, 40)).toEqual(['g']);
  });

  it('is listed, and hit, where a painter lays it somewhere else', () => {
    const lod = frame((n: { id: string }, pose: RectPose, v: View) =>
      defaultDrawOne(n as never, n.id === 'g' ? { ...pose, x: pose.x + 500 } : pose, v));
    expect([...lod.overPaints!()].map(([id]) => id)).toEqual(['g']);
    expect(both(lod, 530, 10)).toEqual(['g']);
  });
});

it('a painter\'s title is measured again when it changes between frames, and not when it does not', async () => {
  await withFace();
  add('g', { x: 0, y: 0, width: 4, height: 4 }, { kind: 'group', data: {} });
  pad();
  const lod = createLodState();
  const title = (text: string, x = 0): DrawCommand => textCommandFromRuns(x, 14, [{ text, fill: INK }], { fontFamily: 'sans-serif', fontSize: 11 });
  const hit = (cmd: DrawCommand, x: number) => {
    const walk = lod.begin('scene');
    walk.recordOver!('g', [cmd]);
    walk.end();
    return pickWalk(scenePickSource(scene, { camera: VIEW, lod, index: { descriptor } }), at(x, 10));
  };
  expect(hit(title('a long enough title'), 60)).toEqual(['g']);
  expect(hit(title('a long enough title'), 60)).toEqual(['g']);
  expect(hit(title('a'), 60)).toEqual([]);
  expect(hit(title('a', 57), 60)).toEqual(['g']);
});

it('the page finds a group by its label past its box, on a canvas a worker paints', async () => {
  await withFace();
  add('g', { x: 0, y: 0, width: 4, height: 4 }, { kind: 'group', data: { label: 'a long enough label' } });
  add('c', { x: 0, y: 0, width: 4, height: 4 }, { parent: 'g' });
  pad();
  for (let i = 0; i < 3; i++) {
    const src = scenePickSource(scene, { camera: VIEW, lod: rungsNow(scene, { view: VIEW, dpr: 1 }), index: { descriptor } });
    expect(pickWalk(src, at(30, 10))).toEqual(['g']);
  }
});

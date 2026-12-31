/** `createSceneOutlinesAdapter`, and the kit booleans adapter on a text operand: what a path made from a node keeps
 *  of it, and where it is stored. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type Paint, solid, solidStroke } from '@weasel-js/paint';
import { asNodeId, createScene, defaultCommitAdapter, type Scene } from '@weasel-js/core';
import { paintToLocalUnits } from '@weasel-js/renderer';
import { registerMarker, type MarkerEntry } from '@weasel-js/stroke';
import type { NodeId } from '@weasel-js/routing';
import {
  boundsOfPath, pathContainsPoint, pathInWorld, type PolygonPath, rotateAboutPoint, transformPoint, pathFromD,
  rectPath, type Path,
} from '@weasel-js/geom';
import { applyBooleanOp, createSceneBooleansAdapter, type SceneLeafReads } from '@weasel-js/editing';
import { withTextPainter } from '@weasel-js/text-tools/testing/textPainter';
import { applyOutlineStroke } from './outlineStroke';
import { applyCreateOutlines } from './createOutlines';
import { createSceneOutlinesAdapter } from './sceneOutlinesAdapter';
import { loadTestFont, TEXT } from '../shared/testing/outlineScene';

type Data = { path?: Path; fill?: unknown; stroke?: unknown; label?: string; [key: string]: unknown };
type Pose = { x: number; y: number; width: number; height: number; rotation?: number; transform?: readonly [number, number, number, number] };
type S = Scene<Data, 'default', Pose>;

function readsOf(scene: S): SceneLeafReads {
  const commit = defaultCommitAdapter(scene, {
    getSelection: () => [...scene.getSelection()],
    setSelection: (ids: readonly NodeId[]) => scene.setSelection(ids),
  });
  return {
    scene: () => scene as never,
    operands: () => ({ get: () => scene.getSelection(), set: (ids) => scene.setSelection([...ids]) }),
    applier: () => ({ applyOps: (ops, label) => { scene.applyBatch(ops, label ?? 'Outline', commit); } }),
    poseDescriptor: () => undefined,
  };
}

function setup(data: Data, generateId?: () => NodeId, turned: Partial<Pose> = {}) {
  const scene: S = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }], ...(generateId ? { generateId } : {}) });
  scene.add({ id: asNodeId('src'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10, ...turned }, data });
  scene.setSelection([asNodeId('src')]);
  return { scene, adapter: createSceneOutlinesAdapter(readsOf(scene)) };
}

const dataOf = (scene: S, id: string) => scene.get(asNodeId(id))!.data;
const idsOf = (result: { kind: string; resultIds?: string[] }) => (result.kind === 'applied' ? result.resultIds! : []);

describe('createSceneOutlinesAdapter on a stroke', () => {
  it('names the group a filled, stroked node becomes as the node was named, and leaves its paths unnamed', () => {
    const { scene, adapter } = setup({
      path: rectPath(0, 0, 10, 10), fill: { paint: solid('#f00') }, stroke: solidStroke('#00f', 2), label: 'Welcome',
    });
    const [group] = idsOf(applyOutlineStroke(adapter));
    expect(scene.get(asNodeId(group!))!.kind).toBe('group');
    expect(dataOf(scene, group!)).toEqual({ label: 'Welcome' });
    const parts = [...scene.childrenOf(asNodeId(group!))];
    expect(parts).toHaveLength(2);
    for (const part of parts) expect(dataOf(scene, part).label).toBeUndefined();
  });

  it('keeps the fill\'s per-anchor colors on the fill it keeps, and on neither the outline nor the group', () => {
    const colors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1];
    const { scene, adapter } = setup({
      path: rectPath(0, 0, 10, 10), fill: { paint: solid('#fff') }, stroke: solidStroke('#00f', 2), vertexColors: colors,
    });
    const [group] = idsOf(applyOutlineStroke(adapter));
    expect(dataOf(scene, group!).vertexColors).toBeUndefined();
    const [fill, outline] = [...scene.childrenOf(asNodeId(group!))];
    expect(dataOf(scene, fill!).vertexColors).toEqual(colors);
    expect(dataOf(scene, outline!).vertexColors).toBeUndefined();
  });

  it('names the one path an unfilled, stroked node becomes as the node was named, in the stroke\'s paint', () => {
    const { scene, adapter } = setup({ path: rectPath(0, 0, 10, 10), fill: null, stroke: solidStroke('#00f', 2), label: 'Frame' });
    const [made] = idsOf(applyOutlineStroke(adapter));
    expect(dataOf(scene, made!)).toMatchObject({ label: 'Frame', fill: { paint: solidStroke('#00f', 2).paint } });
    expect(dataOf(scene, made!).stroke).toBeUndefined();
  });

  it('mints no id a reloaded document already holds', () => {
    let n = 0;
    const { scene, adapter } = setup(
      { path: rectPath(0, 0, 10, 10), fill: { paint: solid('#f00') }, stroke: solidStroke('#00f', 2) },
      () => asNodeId(`n${n++}`),
    );
    const old = ['n0', 'n1', 'n2'];
    for (const id of old) {
      scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: { label: id } });
    }
    n = 0;
    const [group] = idsOf(applyOutlineStroke(adapter));
    const made = [group!, ...scene.childrenOf(asNodeId(group!))];
    expect(made).toHaveLength(3);
    for (const id of made) expect(old).not.toContain(id);
  });

  it('converts a node named twice once', () => {
    const { scene, adapter } = setup({ path: rectPath(0, 0, 10, 10), fill: null, stroke: solidStroke('#00f', 2) });
    const made = idsOf(applyOutlineStroke(adapter, {}, [asNodeId('src'), asNodeId('src')]));
    expect(made).toHaveLength(1);
    expect(scene.roots).toEqual(made);
    scene.undo();
    expect(scene.roots).toEqual(['src']);
  });

  it('outlines a paged stroke where the page draws it, stored in the page\'s frame', () => {
    const scene: S = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('page'), kind: 'group', layer: 'default', pose: { x: 100, y: 50, width: 200, height: 200 }, data: {} });
    scene.add({
      id: asNodeId('src'), kind: 'mark', layer: 'default', parent: asNodeId('page'),
      pose: { x: 10, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10), fill: null, stroke: solidStroke('#00f', 2) },
    });
    scene.setSelection([asNodeId('src')]);
    const [made] = idsOf(applyOutlineStroke(createSceneOutlinesAdapter(readsOf(scene))));
    const node = scene.get(asNodeId(made!))!;
    expect(node.parent).toBe('page');
    // The 2-wide stroke reaches 1 past the 10-square on each side.
    expect(node.pose).toMatchObject({ x: 9, y: 9, width: 12, height: 12 });
  });
});

/** The path node `id` draws, in world. */
const drawnBy = (scene: S, id: string) => {
  const { data, pose } = scene.get(asNodeId(id))!;
  return pathInWorld(data.path!, pose as never);
};

/** Points over the 10-square and past it, off every edge a test draws. */
const GRID = Array.from({ length: 28 * 28 }, (_, i) => ({ x: -4 + (i % 28) * 0.65 + 0.013, y: -4 + Math.floor(i / 28) * 0.65 + 0.017 }));

describe('an aligned, dashed stroke on a turned rect', () => {
  it.each(['inner', 'outer'] as const)('is outlined, and counted, as the upright one turned: %s', (align) => {
    const data = { path: rectPath(0, 0, 10, 10), fill: null, stroke: { ...solidStroke('#00f', 2), align, dash: [3, 2] } };
    const rotation = 0.5;
    const turn = rotateAboutPoint(5, 5, rotation);
    const outline = (turned: Partial<Pose>) => {
      const { scene, adapter } = setup(data, undefined, turned);
      return drawnBy(scene, idsOf(applyOutlineStroke(adapter))[0]!);
    };
    const counted = (turned: Partial<Pose>) => {
      const { scene } = setup(data, undefined, turned);
      scene.add({ id: asNodeId('all'), kind: 'mark', layer: 'default', pose: { x: -20, y: -20, width: 50, height: 50 }, data: { path: rectPath(0, 0, 1, 1) } });
      scene.setSelection([asNodeId('src'), asNodeId('all')]);
      const made = applyBooleanOp(createSceneBooleansAdapter(readsOf(scene)), 'intersect', { strokes: 'unfilled' });
      return drawnBy(scene, idsOf(made)[0]!);
    };
    for (const region of [outline, counted]) {
      const [upright, turned] = [region({}), region({ rotation })];
      const inked = GRID.filter((p) => pathContainsPoint(upright, p.x, p.y));
      expect(inked.length).toBeGreaterThan(20);
      expect(GRID.filter((p) => pathContainsPoint(turned, ...transformPoint(turn, p.x, p.y)))).toEqual(inked);
    }
  });
});

/** A paint of each kind that has a place, in fractions of the box it is drawn on. */
const PLACED: [string, Paint][] = [
  ['linear', { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0.5 }, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }], units: 'bounds' }],
  ['radial', { kind: 'radial-gradient', center: { x: 0.25, y: 0.5 }, radius: 0.5, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }], units: 'bounds' }],
  ['pattern', { kind: 'dots', color: '#f00', size: 4, origin: { x: 1, y: 2 }, units: 'bounds' }],
];

/** `paint` as node `id` places it on its box: numbers rounded, so a trip through another box compares equal. */
const placedOn = (paint: Paint, box: Pose) =>
  JSON.parse(JSON.stringify(paintToLocalUnits(paint, box)), (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : v));

const fillOf = (scene: S, id: string) => (dataOf(scene, id).fill as { paint: Paint }).paint;

describe('a paint placed on its box', () => {
  it.each(PLACED.flatMap(([name, paint]) => [0, 0.6].map((rotation) => ({ name, paint, rotation }))))(
    'stays where the stroke drew it: $name, turned by $rotation', ({ paint, rotation }) => {
      const pose = { x: 0, y: 0, width: 40, height: 20, rotation };
      const { scene, adapter } = setup({ path: rectPath(0, 0, 40, 20), fill: null, stroke: { paint, width: 10 } }, undefined, pose);
      const [made] = idsOf(applyOutlineStroke(adapter));
      const box = scene.get(asNodeId(made!))!.pose;
      expect(box).toMatchObject({ width: expect.closeTo(50, 3) as number });
      expect(placedOn(fillOf(scene, made!), box)).toEqual(placedOn(paint, pose));
    },
  );
});

describe('a marker head with paint of its own', () => {
  let release = () => {};
  afterEach(() => release());
  const BLUE = solid('#00f');
  /** A line down from (0, 0) to (0, 40), 2 wide, ending in a head 6 long and 4 wide, painted as `head` says. */
  function outlinedLine(head: Pick<MarkerEntry, 'fill' | 'outline'>, rotation = 0) {
    release = registerMarker({
      id: 'own-head', reads: [], inset: 0, ...head,
      path: ({ size }) => pathFromD(`M0 0 L${-3 * size} ${size} L${-3 * size} ${-size} Z`) as PolygonPath,
    });
    const { scene, adapter } = setup(
      { path: pathFromD('M0 0 L0 40'), fill: null, stroke: { paint: BLUE, width: 2, markerEnd: 'own-head' } }, undefined,
      { width: 0, height: 40, rotation },
    );
    const [made] = idsOf(applyOutlineStroke(adapter));
    const parts = scene.childrenOf(asNodeId(made!));
    return { scene, ids: parts.length > 0 ? [...parts] : [made!] };
  }

  it('becomes paths of its own over the line, each in its paint', () => {
    const { scene, ids } = outlinedLine({ fill: solid('#f00'), outline: { width: 0.5, paint: solid('#0f0') } });
    expect(ids.map((id) => fillOf(scene, id))).toEqual([BLUE, solid('#f00'), solid('#0f0')]);
    const [line, fill, ring] = ids.map((id) => boundsOfPath(drawnBy(scene, id)));
    expect(line!.width).toBeCloseTo(2);
    expect(fill).toMatchObject({ width: expect.closeTo(4, 3) as number, height: expect.closeTo(6, 3) as number });
    expect(ring!.width).toBeGreaterThan(4.5);
  });

  it('joins the line where it is in the line\'s paint', () => {
    expect(outlinedLine({ fill: 'line' }).ids).toHaveLength(1);
  });

  it.each([0, 0.7])('keeps a gradient turned with the head, its node turned by %d', (rotation) => {
    const [, along] = PLACED[0]!;
    const { scene, ids } = outlinedLine({ fill: { ...along, from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 } } as Paint }, rotation);
    // The head points down in the node's frame, so the gradient along it runs from its base at 34 to its tip at 40.
    const paint = fillOf(scene, ids[1]!) as { from: { x: number; y: number }; to: { x: number; y: number } };
    expect(paint).toMatchObject({
      units: 'bounds', from: { x: expect.closeTo(0.5, 3) as number, y: expect.closeTo(0, 3) as number },
      to: { x: expect.closeTo(0.5, 3) as number, y: expect.closeTo(1, 3) as number },
    });
  });
});

describe('paths made from text', () => {
  beforeEach(loadTestFont);
  withTextPainter();

  /** A note: text with its paper, frame and minimum size, as the sticky tool writes one. */
  const NOTE = {
    ...TEXT(), label: 'note', background: { paint: solid('#ff0') }, padding: 8, overflow: 'clip', shadow: { blur: 4 },
    minSize: { width: 48, height: 48 },
  };

  it('converts text to outlines that keep its label and none of its text', () => {
    const { scene, adapter } = setup({ ...TEXT(), label: 'Hi' });
    const [made] = idsOf(applyCreateOutlines(adapter));
    const keys = Object.keys(dataOf(scene, made!));
    expect(keys).toContain('label');
    for (const key of ['text', 'style', 'runs']) expect(keys).not.toContain(key);
  });

  it('stretches a text\'s stroke with the text', () => {
    const wide = (transform?: Pose['transform']) => {
      const { scene, adapter } = setup({ ...TEXT(), fill: null, stroke: solidStroke('#00f', 4) }, undefined, { width: 200, height: 120, ...(transform ? { transform } : {}) });
      const b = boundsOfPath(drawnBy(scene, idsOf(applyOutlineStroke(adapter))[0]!));
      return b.width;
    };
    expect(wide([2, 0, 0, 1])).toBeCloseTo(2 * wide(), 0);
  });

  it('keeps a paint placed on the text\'s box, for its glyphs and for their stroke', () => {
    const [, paint] = PLACED[0]!;
    const pose = { x: 0, y: 0, width: 200, height: 120 };
    const text = setup({ ...TEXT(), fill: { paint } }, undefined, pose);
    const [glyphs] = idsOf(applyCreateOutlines(text.adapter));
    expect(placedOn(fillOf(text.scene, glyphs!), text.scene.get(asNodeId(glyphs!))!.pose)).toEqual(placedOn(paint, pose));
    const stroked = setup({ ...TEXT(), fill: null, stroke: { paint, width: 4 } }, undefined, pose);
    const [line] = idsOf(applyOutlineStroke(stroked.adapter));
    expect(placedOn(fillOf(stroked.scene, line!), stroked.scene.get(asNodeId(line!))!.pose)).toEqual(placedOn(paint, pose));
  });

  it('unites text with a path into a path, leaving the note\'s text, frame and minimum size behind', () => {
    const scene: S = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('box'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { path: rectPath(0, 0, 1, 1) } });
    scene.add({ id: asNodeId('t'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 200, height: 120 }, data: NOTE });
    scene.setSelection([asNodeId('box'), asNodeId('t')]);
    const [made] = idsOf(applyBooleanOp(createSceneBooleansAdapter(readsOf(scene)), 'union'));
    expect(Object.keys(dataOf(scene, made!)).sort()).toEqual(['fill', 'label', 'path']);
  });
});

import { describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, pathContainsPoint, pathFromD, type Path } from '@weasel-js/geom';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId, type RectPose } from '@weasel-js/core/engine';
import { createSelectionOverlayLayer } from './overlay';

const RED = { kind: 'solid', color: '#f00' } as const;
const DIMS = { width: 400, height: 400, dpr: 1 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function sceneOf() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const mark = (id: string, data: object, extra: object = {}) => scene.add({
    id: asNodeId(id), kind: 'mark', layer: 'main', data, pose: { x: 0, y: 0, width: 100, height: 60 }, ...extra,
  } as never);
  mark('oval', { shape: 'ellipse' });
  mark('ring', { shape: 'ellipse', stroke: { paint: RED, width: 10 } });
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 60 } } as never);
  mark('child', { shape: 'rect' }, { parent: asNodeId('g') });
  mark('wire', { path: pathFromD('M 0 0 L 100 0 L 100 60'), stroke: { paint: RED, width: 4 } });
  mark('arrowed', { path: pathFromD('M 0 0 L 100 0 L 100 60'), stroke: { paint: RED, width: 4, markerEnd: 'arrow', dash: [6, 4] } });
  scene.add({ id: asNodeId('wg'), kind: 'group', layer: 'main', data: { stroke: { paint: RED, width: 4, cap: 'butt' } }, pose: { x: 0, y: 0, width: 100, height: 60 } } as never);
  mark('heir', { path: pathFromD('M 0 0 L 100 0 L 100 60'), stroke: 'inherit' }, { parent: asNodeId('wg') });
  mark('bare', { path: pathFromD('M 0 0 L 100 60') });
  scene.add({ id: asNodeId('line'), kind: 'mark', layer: 'main', data: { stroke: { paint: RED, width: 4 } }, pose: pathFromD('M 0 0 L 100 0 L 100 60') } as never);
  mark('labeled', { shape: 'ellipse' });
  mark('label', { text: 'x' }, { parent: asNodeId('labeled'), pickable: false });
  mark('holder', { shape: 'ellipse' });
  mark('member', { shape: 'rect' }, { parent: asNodeId('holder') });
  return scene;
}

/** A dashed outline cannot be the ink grown by its width, so it traces each node's edge. */
const DASHED = { paint: RED, width: 2, dash: [4, 2], follow: 'shape' } as const;

function layerFor(
  scene: ReturnType<typeof sceneOf>, ids: string[], getPose?: (id: string) => RectPose,
  outline: object = DASHED,
) {
  return createSelectionOverlayLayer<RectPose>({
    getSelection: () => ids.map(asNodeId),
    getPose: getPose ?? ((id) => scene.get(asNodeId(id))!.pose),
    scene,
    handles: false,
    outline: outline as never,
  });
}

const PLAIN = { paint: RED, width: 2, follow: 'shape' } as const;

/** The grown ink's group, and the ink it grows and the ink it cuts. */
function grown(cmds: readonly DrawCommand[]) {
  const group = cmds[0] as GroupDrawCommand;
  const [grow, cut] = group.children as GroupDrawCommand[];
  return { group, grow: grow!, cut: cut!, inks: grow!.children as DrawCommand[] };
}

function traced(cmds: readonly DrawCommand[]): PathDrawCommand[] {
  const group = cmds.find((c): c is GroupDrawCommand => c.kind === 'group');
  return (group?.children ?? []) as PathDrawCommand[];
}

describe("selection outline with follow: 'shape', grown from the ink", () => {
  it('draws the ink in the outline paint, dilates it by the width in device pixels, and cuts the ink out', () => {
    const cmds = layerFor(sceneOf(), ['oval'], undefined, PLAIN).draw(undefined, VIEW, { ...DIMS, dpr: 2 });
    const { group, grow, cut, inks } = grown(cmds);
    expect(group.isolate).toBe(true);
    expect(grow.effects?.[0]?.uniforms).toEqual({ u_radius: 4 });
    expect(cut.composite).toBe('destination-out');
    const [ink] = inks as PathDrawCommand[];
    expect(ink!.fill?.paint).toBe(RED);
    expect(ink!.stroke).toBeUndefined();
    expect(boundsOfPath(ink!.path as Path)).toMatchObject({ x: 0, y: 0, width: 100, height: 60 });
  });

  it("grows a stroked node's own stroke, unbroken, heads and all", () => {
    const [ink] = grown(layerFor(sceneOf(), ['arrowed'], undefined, PLAIN).draw(undefined, VIEW, DIMS)).inks as PathDrawCommand[];
    expect(ink!.fill).toBeUndefined();
    expect(ink!.stroke).toMatchObject({ width: 4, markerEnd: 'arrow', paint: RED });
    expect(ink!.stroke?.dash).toBeUndefined();
  });

  it('grows every selected node in one pass and boxes a group', () => {
    const cmds = layerFor(sceneOf(), ['ring', 'wire', 'g'], undefined, PLAIN).draw(undefined, VIEW, DIMS);
    expect(grown(cmds).inks).toHaveLength(2);
    expect((cmds[1] as PathDrawCommand).kind).toBe('path');
  });

  it('builds no geometry for a move: the ink is drawn where the node now is', () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['line'], undefined, PLAIN);
    layer.draw(undefined, VIEW, DIMS);
    const moved = pathFromD('M 30 20 L 130 20 L 130 80');
    scene.setPose(asNodeId('line'), moved as never);
    const [ink] = grown(layer.draw(undefined, VIEW, DIMS)).inks as PathDrawCommand[];
    expect(ink!.path).toBe(moved);
  });
});

describe("selection outline with follow: 'shape', traced", () => {
  it('strokes the silhouette outward at a fixed screen width, in world space', () => {
    const scene = sceneOf();
    const [cmd] = traced(layerFor(scene, ['oval']).draw(undefined, VIEW, DIMS));
    expect(cmd.path.kind).not.toBe('rect');
    expect(cmd.stroke).toMatchObject({ width: { px: 2 }, align: 'outer' });
    expect(boundsOfPath(cmd.path as Path)).toMatchObject({ x: 0, y: 0, width: 100, height: 60 });
  });

  it("starts outside a stroked node's own stroke", () => {
    const scene = sceneOf();
    const [cmd] = traced(layerFor(scene, ['ring']).draw(undefined, VIEW, DIMS));
    const b = boundsOfPath(cmd.path as Path);
    expect(b.x).toBeCloseTo(-5, 1);
    expect(b.width).toBeCloseTo(110, 1);
  });

  it('reuses the outline across zoom rather than rebuilding it', () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['ring']);
    const first = traced(layer.draw(undefined, VIEW, DIMS))[0].path;
    const zoomed = traced(layer.draw(undefined, { x: 10, y: 0, scale: { x: 3, y: 3 } }, DIMS))[0].path;
    expect(zoomed).toBe(first);
  });

  it('carries a stroked outline through a move in flight', () => {
    const scene = sceneOf();
    let preview: RectPose | null = null;
    const pose = (id: string) => scene.get(asNodeId(id))!.pose;
    const layer = layerFor(scene, ['ring'], pose);
    const envelope = {
      getEffectivePose: (id: string) => preview ?? pose(id),
      getPreviewSources: () => [{ previewPose: () => preview }],
    };
    layer.draw(envelope, VIEW, DIMS);
    preview = { x: 30, y: 20, width: 100, height: 60 };
    const moved = boundsOfPath(traced(layer.draw(envelope, VIEW, DIMS))[0].path as Path);
    // Within offsetPath's refit tolerance (0.1), which may cut a curve's extreme by less than that.
    expect(Math.abs(moved.x - 25)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(moved.y - 15)).toBeLessThanOrEqual(0.1);
  });

  it('keeps the box for a group', () => {
    const scene = sceneOf();
    const cmds = layerFor(scene, ['g']).draw(undefined, VIEW, DIMS);
    expect(traced(cmds)).toHaveLength(0);
    expect((cmds[0] as PathDrawCommand).kind).toBe('path');
  });

  it('traces a shape whose children are all unpickable parts of it, and boxes one holding a member', () => {
    const scene = sceneOf();
    const [cmd] = traced(layerFor(scene, ['labeled']).draw(undefined, VIEW, DIMS));
    expect(cmd!.path.kind).not.toBe('rect');
    expect(traced(layerFor(scene, ['holder']).draw(undefined, VIEW, DIMS))).toHaveLength(0);
  });

  it('traces an open path along the band its stroke covers', () => {
    const scene = sceneOf();
    const edge = traced(layerFor(scene, ['wire']).draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(edge, 50, 1)).toBe(true);
    expect(pathContainsPoint(edge, 99, 30)).toBe(true);
    // Inside the corner the wire turns, where closing it would have filled.
    expect(pathContainsPoint(edge, 70, 20)).toBe(false);
  });

  it('keeps the box for an open path with no stroke', () => {
    const cmds = layerFor(sceneOf(), ['bare']).draw(undefined, VIEW, DIMS);
    expect(traced(cmds)).toHaveLength(0);
  });

  it("traces an arrowed wire's head without widening the rest of it", () => {
    const edge = traced(layerFor(sceneOf(), ['arrowed']).draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(edge, 50, 1)).toBe(true);
    // Unbroken where the dash would leave a gap.
    expect(pathContainsPoint(edge, 8, 1)).toBe(true);
    expect(pathContainsPoint(edge, 50, 4)).toBe(false);
    // The head, wider than the line, near the end.
    expect(boundsOfPath(edge).x + boundsOfPath(edge).width).toBeGreaterThan(104);
  });

  it("carries a moved path's outline onto where it lands", () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['line']);
    const before = boundsOfPath(traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path);
    scene.setPose(asNodeId('line'), pathFromD('M 30 20 L 130 20 L 130 80') as never);
    const after = boundsOfPath(traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path);
    expect(after.x - before.x).toBeCloseTo(30, 4);
    expect(after.y - before.y).toBeCloseTo(20, 4);
    expect(after.width).toBeCloseTo(before.width, 4);
  });

  it("rebuilds an open path's band when its own stroke changes and its path does not", () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['line']);
    const before = traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(before, 100, 61.5)).toBe(false);
    scene.update(asNodeId('line'), { data: { stroke: { paint: RED, width: 4, cap: 'square' } } });
    const after = traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(after, 100, 61.5)).toBe(true);
  });

  it("rebuilds an open path's band when the stroke it inherits changes", () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['heir']);
    const before = traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(before, 100, 61.5)).toBe(false);
    // A square cap reaches past the end without moving the outset.
    scene.update(asNodeId('wg'), { data: { stroke: { paint: RED, width: 4, cap: 'square' } } });
    const after = traced(layer.draw(undefined, VIEW, DIMS))[0].path as Path;
    expect(pathContainsPoint(after, 100, 61.5)).toBe(true);
  });
});

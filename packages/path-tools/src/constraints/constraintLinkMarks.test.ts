import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints, viewWorldToScreen, worldCoords, type PolygonPath } from '@weasel-js/geom';
import { IDENTITY_POSE_COMPOSITION, createScene, fromPlane, planeMap, type RectPose } from '@weasel-js/core';
import { brokenConstraintLinks, constraintLinkNode } from './constraintLinks';
import { constraintLinkMarks, createConstraintLinkMarks } from './constraintLinkMarks';
import type { CanvasExtensionApi, ContributionDepReader, RenderLayer } from '@weasel-js/core';

const poly = (...pts: [number, number][]) => polygonFromPoints(pts.map(([x, y]) => ({ x, y }))) as PolygonPath;
const STYLE = { stroke: '#0e9f8e', conflictStroke: '#e5484d' };
const line = (x0: number, y0: number, x1: number, y1: number): PolygonPath =>
  new PathBuilder().moveTo(x0, y0).lineTo(x1, y1).build() as PolygonPath;

/** A square and a triangle whose anchor 0 is held on the square's bottom edge, at `y` below it. */
function setup(y: number) {
  const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const square = scene.add({ kind: 'mark', layer: 'main', pose: poly([0, 0], [100, 0], [100, 100], [0, 100]), data: {} });
  const triangle = scene.add({ kind: 'mark', layer: 'main', pose: poly([40, y], [40, -50], [10, -50]), data: {} });
  const link = scene.add(constraintLinkNode<unknown>({
    layer: 'main', nodes: [triangle, square], constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] },
  }) as never);
  return { scene, link, square };
}

describe('broken constraint link marks', () => {
  it('finds a link across two anchors no segment joins, though its anchor sits between them', () => {
    const { scene, square } = setup(0);
    const mid = scene.add({ kind: 'mark', layer: 'main', pose: line(50, 50, 60, 50), data: {} });
    const across = scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [mid, square], constraint: { kind: 'onPath', anchor: 0, segment: [2, 4] },
    }) as never);
    const links = brokenConstraintLinks(scene);
    expect(links.map((l) => l.id)).toEqual([across]);
    // No segment to point to: the mark sits at the held anchor, with no dashed line.
    const marks = constraintLinkMarks(links, (p) => p, STYLE);
    expect(marks.some((m) => (m as { stroke?: { dash?: number[] } }).stroke?.dash)).toBe(false);
    expect(marks.length).toBeGreaterThan(0);
  });

  it('points a link to the nearest point of a curved segment stored in reverse, through the handles its path draws', () => {
    const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    // An arch from (0, 0) up and over to (100, 0), its top near y -90.
    const arch = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: new PathBuilder().moveTo(0, 0).curveTo(0, -120, 100, -120, 100, 0).build() as PolygonPath,
    });
    const held = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: line(50, -200, 60, -200) });
    // The segment stored back to front: [arch's 1, arch's 0], numbered after the held line's two anchors.
    scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [held, arch], constraint: { kind: 'onPath', anchor: 0, segment: [3, 2] },
    }) as never);
    const marks = constraintLinkMarks(brokenConstraintLinks(scene), (p) => p, STYLE);
    const dashed = marks.find((m) => (m as { stroke?: { dash?: number[] } }).stroke?.dash) as { path: PolygonPath };
    // The arch's nearest point to (50, -200) is its top, near y -90, not the chord's (50, 0).
    expect(dashed.path.coords[2]).toBeCloseTo(50, 0);
    expect(dashed.path.coords[3]).toBeLessThan(-80);
  });

  it('marks a curved segment a link measures on its stroke', () => {
    const { scene } = setup(0);
    const arch = scene.add({
      kind: 'mark', layer: 'main', data: {}, pose: new PathBuilder().moveTo(0, 0).curveTo(0, -120, 100, -120, 100, 0).build() as PolygonPath,
    });
    const short = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: line(0, 50, 20, 50) });
    scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [short, arch], constraint: { kind: 'equalLength', segments: [[0, 1], [2, 3]] },
    }) as never);
    const [mark] = constraintLinkMarks(brokenConstraintLinks(scene), (p) => p, STYLE);
    const ys = [...worldCoords((mark as unknown as { path: PolygonPath }).path)].filter((_, k) => k % 2 === 1);
    expect(Math.max(...ys.slice(-4))).toBeLessThan(-80);
  });

  it('finds only the links that do not hold', () => {
    expect(brokenConstraintLinks(setup(0).scene)).toEqual([]);
    const { scene, link } = setup(-20);
    expect(brokenConstraintLinks(scene).map((l) => l.id)).toEqual([link]);
  });

  it('marks a broken link in the conflict color, with a dashed line to where it wants its anchor', () => {
    const { scene } = setup(-20);
    const marks = constraintLinkMarks(brokenConstraintLinks(scene), (p) => ({ x: p.x * 2, y: p.y * 2 }), STYLE);
    expect(marks).toHaveLength(2);
    for (const m of marks) expect((m as { stroke: { paint: { color: string } } }).stroke.paint.color).toBe('#e5484d');
    const dashed = marks[1] as { path: PolygonPath; stroke: { dash?: number[] } };
    expect(dashed.stroke.dash).toBeDefined();
    expect(Array.from(dashed.path.coords)).toEqual([80, -40, 80, 0]);
  });

  it('ends the dashed line where the link wants its anchor in the world, under a stretched view too', () => {
    const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const wedge = scene.add({ kind: 'mark', layer: 'main', pose: poly([0, 0], [10, 10], [20, 0]), data: {} });
    const held = scene.add({ kind: 'mark', layer: 'main', pose: poly([0, 10], [-50, 50], [-60, 40]), data: {} });
    scene.add(constraintLinkNode<unknown>({
      layer: 'main', nodes: [held, wedge], constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] },
    }) as never);
    // In the world (0, 10) is nearest (5, 5) on the segment from (0, 0) to (10, 10); stretched by (2, 1) that is (10, 5).
    const marks = constraintLinkMarks(brokenConstraintLinks(scene), (p) => ({ x: p.x * 2, y: p.y }), STYLE);
    const dashed = marks[1] as { path: PolygonPath };
    expect(dashed.path.coords[2]).toBeCloseTo(10, 3);
    expect(dashed.path.coords[3]).toBeCloseTo(5, 3);
  });

  /** Attach `entry` to a stand-in canvas over `scene`; returns its overlay as that canvas draws it, as a one-entry
   *  list, and the detach. */
  function attachTo(entry: ReturnType<typeof createConstraintLinkMarks>, scene: unknown) {
    const canvasKey = {};
    const api = { canvasKey, requestRedraw: () => {} } as unknown as CanvasExtensionApi;
    const detach = entry.attach!(api, { get: () => scene } as unknown as ContributionDepReader);
    const overlay = entry.overlay as RenderLayer<unknown>;
    const layer: RenderLayer<unknown> = {
      ...overlay,
      draw: (data, v, dims) => overlay.draw({ ...(data as object | undefined), canvasKey }, v, dims),
    };
    return { layers: [layer], detach };
  }
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } } as never;
  const draw = (layer: RenderLayer<unknown> | undefined, data?: unknown) => layer!.draw(data, view, undefined as never);

  it('draws the scene\'s broken links as a screen overlay once attached, for a canvas it was attached to only', () => {
    const { scene } = setup(-20);
    const entry = createConstraintLinkMarks(STYLE);
    expect(entry.overlay).toMatchObject({ space: 'screen' });
    const { layers, detach } = attachTo(entry, scene);
    expect(draw(layers[0])).toHaveLength(2);
    // Another canvas's envelope, or plain data, names no canvas it was attached to.
    expect((entry.overlay as RenderLayer<unknown>).draw({ canvasKey: {} }, view, undefined as never)).toEqual([]);
    expect((entry.overlay as RenderLayer<unknown>).draw(undefined, view, undefined as never)).toEqual([]);
    detach();
    expect(draw(layers[0])).toEqual([]);
  });

  it('draws no mark in a view that does not paint a node\'s layer', () => {
    const { scene } = setup(-20);
    const { layers } = attachTo(createConstraintLinkMarks(STYLE), scene);
    const hiding = (painted: boolean) => ({ getChromeState: () => ({ layerIsPainted: () => painted }) });
    expect(draw(layers[0], hiding(true))).toHaveLength(2);
    expect(draw(layers[0], hiding(false))).toEqual([]);
  });

  it('draws a link between paths on one parallax layer through that layer\'s plane, the glyph and the dashed line', () => {
    const parallax = { pan: 0.5, zoom: 0.5 };
    const scene = createScene<Record<string, unknown>, 'main' | 'back', unknown>({
      composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }, { id: 'back', parallax }],
    });
    const square = scene.add({ kind: 'mark', layer: 'back', pose: poly([0, 0], [100, 0], [100, 100], [0, 100]), data: {} });
    const triangle = scene.add({ kind: 'mark', layer: 'back', pose: poly([40, -20], [40, -50], [10, -50]), data: {} });
    scene.add(constraintLinkNode<unknown>({
      layer: 'back', nodes: [triangle, square], constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] },
    }) as never);
    const camera = { x: 40, y: -10, scale: { x: 2, y: 2 } };
    const { layers } = attachTo(createConstraintLinkMarks(STYLE), scene);
    const marks = layers[0]!.draw(undefined, camera, undefined as never);
    const plane = planeMap(camera, parallax);
    const expected = constraintLinkMarks(brokenConstraintLinks(scene), (p) => viewWorldToScreen(camera, fromPlane(plane, p)), STYLE);
    expect(marks).toHaveLength(2);
    expect(marks).toEqual(expected);
    const plain = constraintLinkMarks(brokenConstraintLinks(scene), (p) => viewWorldToScreen(camera, p), STYLE);
    expect(marks).not.toEqual(plain);
  });

  it('gives two links marking one anchor of one node a place each, however each link numbers it', () => {
    const scene = createScene<Record<string, unknown>, 'main', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
    const square = scene.add({ kind: 'mark', layer: 'main', pose: poly([0, 0], [100, 0], [100, 100], [0, 100]), data: {} });
    const left = scene.add({ kind: 'mark', layer: 'main', pose: line(-50, -50, -40, -40), data: {} });
    const right = scene.add({ kind: 'mark', layer: 'main', pose: line(150, -50, 160, -40), data: {} });
    // Each holds the square's anchor 0 coincident with another node's: numbered 0 in one link and 2 in the other.
    scene.add(constraintLinkNode<unknown>({ layer: 'main', nodes: [square, left], constraint: { kind: 'coincident', anchors: [0, 4] } }) as never);
    scene.add(constraintLinkNode<unknown>({ layer: 'main', nodes: [right, square], constraint: { kind: 'coincident', anchors: [2, 0] } }) as never);
    const glyphs = (marks: readonly unknown[]) =>
      marks.filter((m) => !(m as { stroke?: { dash?: number[] } }).stroke?.dash).map((m) => (m as { path: PolygonPath }).path.coords);
    const together = glyphs(constraintLinkMarks(brokenConstraintLinks(scene), (p) => p, STYLE));
    expect(together).toHaveLength(2);
    expect(together[0]).not.toEqual(together[1]);
    const { layers } = attachTo(createConstraintLinkMarks(STYLE), scene);
    const drawn = glyphs(draw(layers[0]));
    expect(drawn).toHaveLength(2);
    expect(drawn[0]).not.toEqual(drawn[1]);
  });

  it('draws a link again once a scrolled container moves its node, with no new scene version', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    // A segment drawn from world (100, 0) to (100, 100), stored in a group at (90, 0), and a root segment whose
    // anchor 0 sits on it at world (100, 50).
    const group = scene.add({ kind: 'group', layer: 'main', data: {}, pose: { x: 90, y: 0, width: 20, height: 100 } });
    const inner = scene.add({ kind: 'mark', parent: group, layer: 'main', data: { path: line(0, 0, 0, 100) }, pose: { x: 10, y: 0, width: 0, height: 100 } });
    const root = scene.add({ kind: 'mark', layer: 'main', data: { path: line(0, 0, 50, 0) }, pose: { x: 100, y: 50, width: 50, height: 0 } });
    scene.add(constraintLinkNode<RectPose>({
      layer: 'main', nodes: [root, inner], constraint: { kind: 'onPath', anchor: 0, segment: [2, 3] },
    }) as never);
    const { layers } = attachTo(createConstraintLinkMarks(STYLE), scene);
    expect(draw(layers[0])).toEqual([]);
    const version = scene.getVersion();
    scene.scroll.set(group, { x: 10, y: 0 });
    expect(scene.getVersion()).toBe(version);
    expect(draw(layers[0])).toHaveLength(2);
  });

  it('draws each canvas its own scene\'s links when one entry is installed in two', () => {
    const entry = createConstraintLinkMarks(STYLE);
    const broken = attachTo(entry, setup(-20).scene);
    const holding = attachTo(entry, setup(0).scene);
    expect(draw(broken.layers[0])).toHaveLength(2);
    expect(draw(holding.layers[0])).toEqual([]);
    holding.detach();
    expect(draw(broken.layers[0])).toHaveLength(2);
  });
});

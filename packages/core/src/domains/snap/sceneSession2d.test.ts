import { describe, expect, it } from 'vitest';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { createScene } from 'core/scene/scene';
import type { RectPose, Scene } from 'core/scene/types';
import { poseBoxes } from 'interactions/actions/targets/drawnBoxes';
import { createSnapSession2d } from './sceneSession2d';
import type { SnapCollect, SnapSource } from './types';

const STROKED = { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#f00' }, width: 10 } };

function fixture() {
  const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const a = s.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: STROKED });
  const b = s.add({ kind: 'mark', layer: 'main', pose: { x: 200, y: 0, width: 100, height: 100 }, data: {} });
  return { scene: s as unknown as Scene<unknown, string, unknown>, a: a as string, b: b as string };
}

function spy(seen: SnapCollect[]): SnapSource {
  return { id: 'spy', roles: ['box', 'pointer'], collect(q) { seen.push(q); return []; } };
}

describe('createSnapSession2d', () => {
  it('hands a move\'s sources the subject\'s drawn box where the drag puts it, and a drawn-box reader', () => {
    const { scene, a, b } = fixture();
    const seen: SnapCollect[] = [];
    const s = createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, sources: [spy(seen)], gesture: 'move', press: { x: 0, y: 0 }, ids: [a],
    });
    s.at({ x: 10, y: 20 }, { suspend: false, constrain: false });
    expect(seen[0].box).toEqual({ x: 5, y: 15, width: 110, height: 110 });
    expect(seen[0].drawnBox?.(a)).toEqual({ x: -5, y: -5, width: 110, height: 110 });
    expect(seen[0].drawnBox?.(b)).toEqual({ x: 200, y: 0, width: 100, height: 100 });
    expect(seen[0].probes.map((p) => p.id)).toEqual(['box.min', 'box.center', 'box.max']);
  });

  it('measures with the host\'s drawnBoxes source, the one its actions read', () => {
    const { scene, a } = fixture();
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, sources: [spy(seen)], gesture: 'move', press: { x: 0, y: 0 }, ids: [a],
      drawnBoxes: poseBoxes,
    }).at({ x: 0, y: 0 }, { suspend: false, constrain: false });
    expect(seen[0].drawnBox?.(a)).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('throws when two sources share an id, as a canvas does', () => {
    const { scene } = fixture();
    const twin = (): SnapSource => ({ id: 'twin', roles: ['pointer'], collect: () => [] });
    expect(() => createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, sources: [twin(), twin()], gesture: 'point', press: { x: 0, y: 0 },
    })).toThrow(/twin/);
  });

  it('carries no subject box for a point gesture', () => {
    const { scene: sc } = fixture();
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene: sc, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, sources: [spy(seen)], gesture: 'point', press: { x: 1, y: 1 },
    }).at({ x: 3, y: 4 }, { suspend: false, constrain: false });
    expect(seen[0].box).toBeUndefined();
    expect(seen[0].probes).toEqual([{ id: 'pointer', at: { x: 3, y: 4 }, role: 'pointer' }]);
  });

  it('hands sources each node\'s own frame: from its corner, along its axes, turned as it is drawn', () => {
    const sc = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const g = sc.add({ kind: 'group', layer: 'main', pose: { x: 10, y: 20, width: 40, height: 20, rotation: Math.PI / 2 }, data: {} }) as string;
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene: sc as unknown as Scene<unknown, string, unknown>, view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      sources: [spy(seen)], gesture: 'point', press: { x: 0, y: 0 },
    }).at({ x: 1, y: 1 }, { suspend: false, constrain: false });
    const frame = seen[0].frameOf?.(g);
    // The corner is (-20, -10) from the center (30, 30); a quarter turn carries it to (10, -20).
    const corner = frame!.toWorld({ x: 0, y: 0 });
    expect(corner.x).toBeCloseTo(40, 9);
    expect(corner.y).toBeCloseTo(10, 9);
    const back = frame!.toLocal(frame!.toWorld({ x: 3, y: 7 }))!;
    expect(back.x).toBeCloseTo(3, 9);
    expect(back.y).toBeCloseTo(7, 9);
    expect(seen[0].frameOf?.('nowhere')).toBeUndefined();
  });

  it('puts a move\'s geometry probe on the subject\'s own outline nearest the press, as a canvas does', () => {
    const { scene, b } = fixture();
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move', press: { x: 205, y: 50 }, ids: [b],
      sources: [{ id: 'outline', roles: ['geometry'], collect(q) { seen.push(q); return []; } }],
    }).at({ x: 205, y: 50 }, { suspend: false, constrain: false });
    const [probe] = seen[0].probes;
    expect(probe.id).toBe('geometry');
    expect(probe.at.x).toBeCloseTo(200, 9);
    expect(probe.at.y).toBeCloseTo(50, 9);
  });

  it('offers a node\'s anchors, in world, only to a source listing the anchor role', () => {
    const { scene, a } = fixture();
    const anchorSeen: SnapCollect[] = [];
    const boxSeen: SnapCollect[] = [];
    createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move', press: { x: 0, y: 0 }, ids: [a],
      anchors: (id) => (id === a ? [{ x: 25, y: 10 }, { x: 75, y: 10 }] : null),
      sources: [
        { id: 'pegs', roles: ['anchor'], collect(q) { anchorSeen.push(q); return []; } },
        { id: 'boxes', roles: ['box'], collect(q) { boxSeen.push(q); return []; } },
      ],
    }).at({ x: 10, y: 20 }, { suspend: false, constrain: false });
    expect(anchorSeen[0].probes).toEqual([
      { id: `anchor:${a}:0`, at: { x: 35, y: 30 }, role: 'anchor' },
      { id: `anchor:${a}:1`, at: { x: 85, y: 30 }, role: 'anchor' },
    ]);
    expect(boxSeen[0].probes.some((p) => p.role === 'anchor')).toBe(false);
  });

  it('looks for a move\'s geometry probe within the reach in the parallax plane\'s units', () => {
    // Plane units are half a camera unit here, so the 8px reach is 16 of them.
    const { scene, b } = fixture();
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move', press: { x: 211, y: 50 }, ids: [b],
      plane: { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } },
      sources: [{ id: 'outline', roles: ['geometry'], collect(q) { seen.push(q); return []; } }],
    }).at({ x: 211, y: 50 }, { suspend: false, constrain: false });
    expect(seen[0].probes[0].at.x).toBeCloseTo(200, 9);
  });

  it('puts a group\'s geometry probe on its members\' outline', () => {
    const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = s.add({ kind: 'group', layer: 'main', pose: { x: 200, y: 0, width: 100, height: 100 }, data: null });
    s.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {}, parent: g });
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene: s as unknown as Scene<unknown, string, unknown>, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move',
      press: { x: 205, y: 50 }, ids: [g as string],
      sources: [{ id: 'outline', roles: ['geometry'], collect(q) { seen.push(q); return []; } }],
    }).at({ x: 205, y: 50 }, { suspend: false, constrain: false });
    expect(seen[0].probes[0].at.x).toBeCloseTo(200, 9);
  });

  it('places no geometry probe on an outline the view does not draw, falling back to the press', () => {
    const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const g = s.add({ kind: 'group', layer: 'main', pose: { x: 200, y: 0, width: 100, height: 100 }, data: null });
    s.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {}, parent: g });
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene: s as unknown as Scene<unknown, string, unknown>, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move',
      press: { x: 205, y: 50 }, ids: [g as string],
      // The group is drawn as one box, so none of its members' paths shows.
      lod: { rungOf: (id) => (id === g ? 'box' : undefined), skips: (id) => id === g },
      sources: [{ id: 'outline', roles: ['geometry'], collect(q) { seen.push(q); return []; } }],
    }).at({ x: 205, y: 50 }, { suspend: false, constrain: false });
    expect(seen[0].probes[0].at).toEqual({ x: 205, y: 50 });
  });

  it('looks for a move\'s geometry probe within the widest reach of the sources taking that role', () => {
    const { scene, b } = fixture();
    const seen: SnapCollect[] = [];
    createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move', press: { x: 212, y: 50 }, ids: [b],
      sources: [{ id: 'outline', roles: ['geometry'], reachPx: 20, collect(q) { seen.push(q); return []; } }],
    }).at({ x: 212, y: 50 }, { suspend: false, constrain: false });
    expect(seen[0].probes[0].at.x).toBeCloseTo(200, 9);
  });

  it('holds a move to `along`, and leaves out the sources `omit` names', () => {
    const { scene, b } = fixture();
    const seen: SnapCollect[] = [];
    const s = createSnapSession2d({
      scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, gesture: 'move', press: { x: 0, y: 0 }, ids: [b],
      along: [1, 0], omit: ['gone'],
      sources: [spy(seen), { id: 'gone', roles: ['box'], collect() { throw new Error('asked'); } }],
    });
    expect(s.at({ x: 10, y: 20 }, { suspend: false, constrain: false }).point).toEqual({ x: 10, y: 0 });
    expect(seen).toHaveLength(1);
  });
});

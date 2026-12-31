import { describe, expect, it } from 'vitest';
import type { SnapMark } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { Guide } from '../guides/types';
import { alignmentSnapSource } from './alignment';
import { gridSnapSource } from './grid';
import { drive, expectNear, moveBy, sceneOf } from './testing/session';

const lines = (cands: readonly Guide[]) => alignmentSnapSource({ getCandidates: () => cands });
const BOX: Bounds = { x: 100, y: 100, width: 50, height: 50 };

describe('alignmentSnapSource', () => {
  it('is a target over box and pointer probes', () => {
    expect(alignmentSnapSource()).toMatchObject({ id: 'alignment', roles: ['box', 'pointer'] });
    expect(alignmentSnapSource().tier).toBeUndefined();
  });

  it('lands the box edge on a line in reach, and marks it', () => {
    const out = moveBy({ sources: [lines([{ id: 'L', axis: 'x', offset: 96 }])], box: BOX, reachPx: 5 }).by(0, 0);
    expectNear(out.point, { x: -4, y: 0 });
    expect(out.marks).toEqual([{ kind: 'line', from: { x: 96, y: 100 }, to: { x: 96, y: 150 } }]);
  });

  it('reads reach in screen px through the view', () => {
    const at = (scale: number) =>
      moveBy({ sources: [lines([{ id: 'L', axis: 'x', offset: 96 }])], box: BOX, reachPx: 5, scale }).by(0, 0).point.x;
    // 4 world units is 8px at 2x, 2px at 0.5x.
    expect(at(2)).toBe(0);
    expect(at(0.5)).toBeCloseTo(-4, 9);
  });

  it('leaves the box alone and draws nothing on a miss', () => {
    const out = moveBy({ sources: [lines([{ id: 'L', axis: 'x', offset: 300 }])], box: BOX }).by(0, 0);
    expect(out).toMatchObject({ point: { x: 0, y: 0 }, held: false, marks: [] });
  });

  it('matches the union box of a selection, edges and center', () => {
    // A at x 100..150 and B at 180..260: the union runs 100..260, centered on 180.
    const union = (offset: number) => {
      const { scene, ids } = sceneOf([{ x: 100, y: 100, width: 50, height: 50 }, { x: 180, y: 100, width: 80, height: 50 }]);
      return moveBy({ sources: [lines([{ id: 'u', axis: 'x', offset }])], scene, ids }).by(0, 0).point.x;
    };
    expect(union(262)).toBeCloseTo(2, 9);
    expect(union(181)).toBeCloseTo(1, 9);
  });

  it('measures a turned subject by its ink, not its stored box', () => {
    // 40x10 turned a quarter turn: ink spans x 55..65, the stored box 40..80.
    const { scene, ids } = sceneOf([{ x: 40, y: 0, width: 40, height: 10, rotation: Math.PI / 2 }]);
    const out = moveBy({ sources: [lines([{ id: 'L', axis: 'x', offset: 50 }])], scene, ids, reachPx: 6 }).by(0, 0);
    expectNear(out.point, { x: -5, y: 0 });
  });

  it('measures the dragged box as it is drawn, stroke included', () => {
    // A 10-wide stroke reaches 5 past the box: its drawn left edge is at 95.
    const stroked = { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#f00' }, width: 10 } };
    const { scene, ids } = sceneOf([{ ...BOX, data: stroked }]);
    const out = moveBy({ sources: [lines([{ id: 'L', axis: 'x', offset: 92 }])], scene, ids, reachPx: 3 }).by(0, 0);
    expectNear(out.point, { x: -3, y: 0 });
  });

  it('snaps an inserted point to a line', () => {
    const out = drive({ sources: [lines([{ id: 'gx', axis: 'x', offset: 200 }])], reachPx: 5 }).at({ x: 197, y: 80 });
    expectNear(out.point, { x: 200, y: 80 });
  });

  it('snaps a resize\'s moving edge to a line', () => {
    // Pinning the west edge of 100..150 moves the east edge.
    const { scene, ids } = sceneOf([BOX]);
    const edge = { x: 150, y: 125 };
    const out = drive({
      sources: [lines([{ id: 'r', axis: 'x', offset: 152 }])], gesture: 'resize', press: edge, reachPx: 5,
      scene, ids, handle: { x: 'min', y: 'free' },
    }).at(edge);
    expectNear(out.point, { x: 152, y: 125 });
  });

  it('beats the grid on its axis while the grid holds the other', () => {
    const sources = [gridSnapSource({ spacing: 10 }), lines([{ id: 'L', axis: 'x', offset: 96 }])];
    // On y the box's center, at 132, is the nearest a grid line.
    expectNear(moveBy({ sources, box: BOX }).by(0, 7).point, { x: -4, y: 5 });
  });

  it('aligns to a page box', () => {
    const page: Bounds = { x: 0, y: 0, width: 500, height: 500 };
    const out = moveBy({ sources: [alignmentSnapSource({ page: () => page })], box: { x: 3, y: 200, width: 10, height: 10 } }).by(0, 0);
    expectNear(out.point, { x: -3, y: 0 });
  });

  it('carries a page box into the parallax plane a node moves in, as a guide is', () => {
    // plane = 2 * camera - 100: the page's left edge at camera 60 lies at plane 20.
    const plane = { scale: { x: 2, y: 2 }, offset: { x: -100, y: 0 } };
    const page: Bounds = { x: 60, y: 0, width: 100, height: 100 };
    const box = { x: 0, y: 300, width: 10, height: 10 };
    const out = moveBy({ sources: [alignmentSnapSource({ page })], box, plane }).by(30, 0);
    expectNear(out.point, { x: 20, y: 0 });
  });

  describe('over a scene', () => {
    it('aligns to the subject\'s siblings, and marks the line out to the farthest one', () => {
      const { scene, ids } = sceneOf([
        { x: 0, y: 0, width: 20, height: 20 },
        { x: 0, y: 100, width: 20, height: 20 },
        { x: 2, y: 300, width: 20, height: 20 },
      ]);
      const out = moveBy({ sources: [alignmentSnapSource({ color: '#e0397f' })], ids: [ids[2]], scene }).by(-1, 5);
      expectNear(out.point, { x: -2, y: 5 });
      // At the snapped position the box spans y 305..325, below both siblings.
      expect(out.marks).toContainEqual({ kind: 'line', from: { x: 0, y: 0 }, to: { x: 0, y: 325 }, color: '#e0397f' });
      expect(out.marks.every((m: SnapMark) => m.kind === 'line' && m.color === '#e0397f')).toBe(true);
    });

    it('matches a rotated selection against a rotated sibling, ink to ink', () => {
      // 40x10 at a quarter turn: the sibling's ink spans x 55..65, the
      // dragged one's 115..125. A -48 drag puts its left edge at 67.
      const { scene, ids } = sceneOf([
        { x: 40, y: 0, width: 40, height: 10, rotation: Math.PI / 2 },
        { x: 100, y: 100, width: 40, height: 10, rotation: Math.PI / 2 },
      ]);
      const out = moveBy({ sources: [alignmentSnapSource()], ids: [ids[1]], scene }).by(-48, 0);
      expect(out.point.x).toBeCloseTo(-50, 9);
    });

    it('measures siblings by their drawn boxes, as it measures the subject', () => {
      // Stroke 10 grows each box 5 a side: A is drawn -5..105, B 195..305.
      const stroked = { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#f00' }, width: 10 } };
      const { scene, ids } = sceneOf([
        { x: 0, y: 0, width: 100, height: 100, data: stroked },
        { x: 200, y: 0, width: 100, height: 100, data: stroked },
      ]);
      // An 88 drag puts A's drawn right edge at 193, 2 short of B's drawn left
      // edge; its pose edge (188) is 12 short of B's pose edge.
      const out = moveBy({ sources: [alignmentSnapSource()], ids: [ids[0]], scene }).by(88, 0);
      expectNear(out.point, { x: 90, y: 0 });
    });

    it('lines up a point gesture with the top-level nodes', () => {
      const { scene } = sceneOf([{ x: 0, y: 0, width: 20, height: 20 }]);
      expectNear(drive({ sources: [alignmentSnapSource()], scene }).at({ x: 23, y: 50 }).point, { x: 20, y: 50 });
    });

    it('lines up a point gesture whose subject is no node, such as a guide being moved, with the top-level nodes', () => {
      const { scene } = sceneOf([{ x: 0, y: 0, width: 20, height: 20 }]);
      const run = drive({ sources: [alignmentSnapSource()], scene, ids: ['guide-1'] });
      expectNear(run.at({ x: 23, y: 50 }).point, { x: 20, y: 50 });
    });
  });

  it('filter keeps a rejected sibling from offering lines', () => {
    const { scene, ids } = sceneOf([BOX, { x: 40, y: 300, width: 50, height: 50, data: { skip: true } }]);
    // The sibling's right edge is at 90; the box's left edge at 100 is 10 away.
    const run = (filter?: (n: { data: unknown }) => boolean) =>
      moveBy({ sources: [alignmentSnapSource({ ...(filter ? { filter } : {}) })], scene, ids: [ids[0]], reachPx: 12 }).by(0, 0);
    expectNear(run().point, { x: -10, y: 0 });
    expect(run((n) => !(n.data as { skip?: boolean }).skip)).toMatchObject({ point: { x: 0, y: 0 }, marks: [] });
  });
});

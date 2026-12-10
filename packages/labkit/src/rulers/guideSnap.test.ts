import type { SnapSource } from '@weasel-js/core';
import { guideSnapSource } from '@weasel-js/guides';
import { describe, expect, it } from 'vitest';
import { createPointSnapDep, FREE_SNAP } from './guideSnap';

const view = () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } });

/** A dep snapping to a vertical guide at x 100 and a horizontal one at y 10, at zoom 1. */
const dep = () =>
  createPointSnapDep(
    [
      guideSnapSource({
        getGuides: () => [
          { id: 'v', axis: 'x', offset: 100 },
          { id: 'h', axis: 'y', offset: 10 },
        ],
      }),
    ],
    view,
  );

describe('createPointSnapDep', () => {
  it('snaps a point to a guide within reach', () => {
    const session = dep().begin({ gesture: 'point', press: { x: 97, y: 50 } });
    expect(session.at({ x: 97, y: 50 }, FREE_SNAP).point).toEqual({ x: 100, y: 50 });
  });

  it('asks no source the gesture omits, and asks the ones it adds', () => {
    const omitted = dep().begin({ gesture: 'point', press: { x: 97, y: 50 }, omit: ['guides'] });
    expect(omitted.at({ x: 97, y: 50 }, FREE_SNAP).point).toEqual({ x: 97, y: 50 });

    const corner: SnapSource = {
      id: 'corner',
      roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes)
          yield { probe: p.id, locus: { at: { x: 200, y: 200 }, dirs: [] } };
      },
    };
    const added = dep().begin({
      gesture: 'point',
      press: { x: 197, y: 198 },
      sources: [corner],
    });
    expect(added.at({ x: 197, y: 198 }, FREE_SNAP).point).toEqual({ x: 200, y: 200 });
  });

  it('holds an axis-constrained point to its axis, snapping or suspended', () => {
    const session = dep().begin({ gesture: 'point', press: { x: 0, y: 0 }, constrain: 'axis' });
    expect(session.at({ x: 20, y: 3 }, { suspend: true, constrain: true }).point).toEqual({
      x: 20,
      y: 0,
    });
    // The horizontal guide at y 10 is within reach of (20, 3), but off the axis the point is held to.
    expect(session.at({ x: 20, y: 3 }, { suspend: false, constrain: true }).point.y).toBe(0);
  });

  it('measures guides in the gesture’s plane', () => {
    const plane = { scale: { x: 1, y: 1 }, offset: { x: 50, y: 0 } };
    const session = dep().begin({ gesture: 'point', press: { x: 148, y: 50 }, plane: () => plane });
    expect(session.at({ x: 148, y: 50 }, FREE_SNAP).point).toEqual({ x: 150, y: 50 });
  });
});

import { describe, expect, it } from 'vitest';
import type { SnapDep } from 'interactions/actions/depTypes/snapDep';
import { createBareSnapSession } from './session2d';
import { createSnapOutcomeStore } from './outcomeStore';
import { createSpanSnap } from './spanSnap';
import { sceneOfPaths, sessionDep } from './testing/sessionDep';
import type { SnapSource } from './types';

const FREE = { suspend: false, constrain: false };

/** A point target at (10, 10) for the pointer, marked while met. */
const dot: SnapSource = {
  id: 'dot', roles: ['pointer'],
  *collect(q) {
    for (const p of q.probes) {
      yield { probe: p.id, locus: { at: { x: 10, y: 10 }, dirs: [] }, mark: { kind: 'point', at: { x: 10, y: 10 }, glyph: 'anchor' } };
    }
  },
};

describe('createSpanSnap', () => {
  it('keeps the start\'s point mark drawn once the start has snapped to it', () => {
    const store = createSnapOutcomeStore();
    const span = createSpanSnap(sessionDep(sceneOfPaths([]), [dot], 1, store));
    const landed = span.start({ x: 12, y: 11 }, FREE);
    expect(landed.point).toEqual({ x: 10, y: 10 });
    expect(store.get()).toEqual([{ kind: 'point', at: { x: 10, y: 10 }, glyph: 'anchor' }]);
    expect(span.end({ x: 50, y: 50 }, FREE).point).toEqual({ x: 50, y: 50 });
    expect(store.get()).toEqual([]);
    span.start({ x: 11, y: 10 }, FREE);
    span.close();
    expect(store.get()).toEqual([]);
  });
});

describe('createSpanSnap: the container it snaps in', () => {
  it('reopens the end\'s session when the container changes, and only then', () => {
    const begun: Array<string | undefined> = [];
    const dep: SnapDep = {
      begin: (req) => {
        begun.push(req.parent);
        return { at: (p) => ({ point: p, held: false, marks: [] }), angle: (theta) => ({ theta, marks: [] }), end: () => {} };
      },
    };
    let parent: string | undefined = 'g';
    const span = createSpanSnap(dep, undefined, () => (parent === undefined ? {} : { parent }));
    span.start({ x: 0, y: 0 }, FREE);
    span.end({ x: 5, y: 5 }, FREE);
    span.end({ x: 6, y: 6 }, FREE);
    parent = undefined;
    span.end({ x: 7, y: 7 }, FREE);
    expect(begun).toEqual(['g', 'g', undefined]);
  });
});

describe('createSpanSnap.end about another point', () => {
  it('turns that end about it, and keeps the start, its landing, and its session', () => {
    const begun: unknown[] = [];
    const dep: SnapDep = {
      begin: (req) => {
        begun.push(req.origin);
        const inner = createBareSnapSession(req);
        return { ...inner, at: (p, mods) => ({ ...inner.at(p, mods), landing: 'landed' }) };
      },
    };
    const held = { suspend: false, constrain: true };
    const span = createSpanSnap(dep, () => ({ step: Math.PI / 2 }));
    span.start({ x: 0, y: 0 }, FREE);
    for (const x of [50, 60]) {
      expect(span.end({ x, y: 10 }, held).point).toMatchObject({ x, y: expect.closeTo(0, 9) });
      expect(span.end({ x, y: 10 }, held, { x: 0, y: 8 }).point).toMatchObject({ x, y: expect.closeTo(8, 9) });
    }
    expect(begun).toEqual([undefined, { x: 0, y: 0 }, { x: 0, y: 8 }]);
    expect(span.landingAt('start', { x: 0, y: 0 })).toBe('landed');
  });
});

describe('createSpanSnap.landingAt', () => {
  /** Rounds each point to the integer grid, reporting the point it rounded to as its landing. */
  const grid: SnapDep = {
    begin: () => ({
      at: (p) => {
        const point = { x: Math.round(p.x), y: Math.round(p.y) };
        return { point, held: true, marks: [], landing: { exact: point } };
      },
      angle: (theta) => ({ theta, marks: [] }),
      end: () => {},
    }),
  };

  it('answers the landing of the end a point is where it snapped to, and none for another point', () => {
    const span = createSpanSnap(grid);
    span.start({ x: 1.2, y: 2.1 }, FREE);
    span.end({ x: 4.8, y: 6.3 }, FREE);
    expect(span.landingAt('start', { x: 1, y: 2 })).toEqual({ exact: { x: 1, y: 2 } });
    expect(span.landingAt('end', { x: 5, y: 6 })).toEqual({ exact: { x: 5, y: 6 } });
    expect(span.landingAt('end', { x: 5, y: 7 })).toBeUndefined();
  });

  it('keeps each landing with its endpoint when both project to the same point', () => {
    const dep: SnapDep = {
      begin: (req) => {
        const inner = createBareSnapSession(req);
        return {
          ...inner,
          at: (p, mods) => ({
            ...inner.at(p, mods),
            ...(mods.suspend ? {} : { landing: { ...p, z: req.origin ? 10 : 0 } }),
          }),
        };
      },
    };
    const span = createSpanSnap(dep);
    const point = { x: 1, y: 2 };
    span.start(point, FREE);
    span.end(point, FREE);
    expect(span.landingAt('start', point)).toEqual({ ...point, z: 0 });
    expect(span.landingAt('end', point)).toEqual({ ...point, z: 10 });
    span.end(point, { ...FREE, suspend: true });
    expect(span.landingAt('end', point)).toBeUndefined();
  });

  it('drops the start\'s landing once something else places the start', () => {
    const span = createSpanSnap(grid);
    span.start({ x: 1.2, y: 2.1 }, FREE);
    span.anchor({ x: 3, y: 3 });
    expect(span.landingAt('start', { x: 1, y: 2 })).toBeUndefined();
  });

  it('drops the last end\'s landing when a new start is placed, by `start` or by `anchor`', () => {
    // The grid, landing nothing while snapping is suspended.
    const loose: SnapDep = {
      begin: () => ({
        at: (p, mods) => {
          if (mods.suspend) return { point: p, held: false, marks: [] };
          const point = { x: Math.round(p.x), y: Math.round(p.y) };
          return { point, held: true, marks: [], landing: { exact: point } };
        },
        angle: (theta) => ({ theta, marks: [] }),
        end: () => {},
      }),
    };
    const span = createSpanSnap(loose);
    span.start({ x: 1.2, y: 2.1 }, FREE);
    span.end({ x: 4.8, y: 6.3 }, FREE);
    span.start({ x: 5, y: 6 }, { suspend: true, constrain: false });
    expect(span.landingAt('end', { x: 5, y: 6 })).toBeUndefined();
    span.end({ x: 8.8, y: 8.8 }, FREE);
    span.anchor({ x: 2.5, y: 2.5 });
    expect(span.landingAt('end', { x: 9, y: 9 })).toBeUndefined();
  });

  it('reports a start that `anchor` placed as not held, though the start it replaced was', () => {
    const span = createSpanSnap(sessionDep(sceneOfPaths([]), [dot]));
    span.start({ x: 12, y: 11 }, FREE);
    expect(span.startHeld()).toBe(true);
    expect(span.anchor({ x: 40, y: 40 })).toBe(true);
    expect(span.startHeld()).toBe(false);
    span.close();
  });
});

it('shows the marks of the latest end after returning to the regular anchor', () => {
  const store = createSnapOutcomeStore();
  const span = createSpanSnap(sessionDep(sceneOfPaths([]), [dot], 1, store));
  span.start({ x: 0, y: 0 }, FREE);
  span.end({ x: 11, y: 10 }, FREE);
  span.end({ x: 40, y: 40 }, FREE, { x: 20, y: 20 });
  expect(store.held()).toBe(false);
  const regular = span.end({ x: 11, y: 10 }, FREE);
  expect(store.held()).toBe(true);
  expect(store.get()).toEqual(regular.marks);
});

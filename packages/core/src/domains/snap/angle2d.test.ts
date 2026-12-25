import { describe, expect, it } from 'vitest';
import type { SnapBegin, SnapMods } from 'interactions/actions/snapDep';
import { createSnapOutcomeStore } from './outcomeStore';
import { rotationSnapSource } from './rotationSource';
import { createSession2d } from './session2d';
import type { SnapSource } from './types';
import { DEG_TO_RAD } from '@weasel-js/geom';

const FREE: SnapMods = { suspend: false, constrain: false };
const SHIFT: SnapMods = { suspend: false, constrain: true };

/** One angle target, for any angle gesture. */
const at = (angle: number): SnapSource => ({
  id: `at-${angle}`, roles: [], gestures: ['rotate', 'handle'], collect: () => [],
  *angles() { yield { angle }; },
});

function session(req: Partial<SnapBegin>, sources: readonly SnapSource[]) {
  return createSession2d({
    req: { gesture: 'rotate', press: { x: 100, y: 0 }, pivot: { x: 0, y: 0 }, ...req },
    sources,
    probes: [],
    view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }),
    reachPx: 8,
    store: createSnapOutcomeStore(),
  });
}

describe('SnapSession.angle', () => {
  it('hands sources one exclude array for the whole gesture, so they can cache by it', () => {
    const seen: (readonly string[])[] = [];
    const spy: SnapSource = { id: 'spy', roles: [], gestures: ['rotate'], collect: () => [], *angles(q) { seen.push(q.exclude); } };
    const s = session({ ids: ['me'] }, [spy]);
    s.angle(0.1, FREE);
    s.angle(0.2, FREE);
    expect(seen[0]).toEqual(['me']);
    expect(seen[1]).toBe(seen[0]);
    const bare = session({}, [spy]);
    bare.angle(0.1, FREE);
    bare.angle(0.2, FREE);
    expect(seen[3]).toBe(seen[2]);
  });

  it('reaches 8px of arc at the press radius', () => {
    // 8px at a 100px radius is about 4.6°.
    expect(session({}, [at(0)]).angle(4 * DEG_TO_RAD, FREE).theta).toBeCloseTo(0, 9);
    expect(session({}, [at(0)]).angle(5 * DEG_TO_RAD, FREE).theta).toBeCloseTo(5 * DEG_TO_RAD, 9);
  });

  it('reaches no more than a twelfth of a turn from a press near the pivot', () => {
    const s = session({ press: { x: 2, y: 0 } }, [at(0)]);
    expect(s.angle(25 * DEG_TO_RAD, FREE).theta).toBeCloseTo(0, 9);
    expect(s.angle(40 * DEG_TO_RAD, FREE).theta).toBeCloseTo(40 * DEG_TO_RAD, 9);
  });

  it('takes its reach as an angle when the gesture names one', () => {
    const s = session({ gesture: 'handle', reachRad: 6 * DEG_TO_RAD }, [at(0)]);
    expect(s.angle(5 * DEG_TO_RAD, FREE).theta).toBeCloseTo(0, 9);
    expect(s.angle(7 * DEG_TO_RAD, FREE).theta).toBeCloseTo(7 * DEG_TO_RAD, 9);
  });

  it('gives a handle drag no rotation targets', () => {
    const s = session({ gesture: 'handle', reachRad: 6 * DEG_TO_RAD }, [rotationSnapSource()]);
    expect(s.angle(89 * DEG_TO_RAD, FREE).theta).toBeCloseTo(89 * DEG_TO_RAD, 9);
  });

  it('steps by a step that does not divide a turn', () => {
    const s = session({ constrain: { step: 0.7 } }, []);
    expect(s.angle(6.4, SHIFT).theta).toBeCloseTo(6.3, 9);
    expect(s.angle(-0.3, SHIFT).theta).toBeCloseTo(0, 9);
  });

  it("breaks a tie by a source's yield order, not by noise in the gap", () => {
    // Both a hair from 10°; the second is nearer by less than a tie.
    const first = 10 * DEG_TO_RAD + 2e-12;
    const twice: SnapSource = {
      id: 'twice', roles: [], gestures: ['rotate'], collect: () => [],
      *angles() { yield { angle: first }; yield { angle: 10 * DEG_TO_RAD - 1e-12 }; },
    };
    expect(session({}, [twice]).angle(10 * DEG_TO_RAD, FREE).theta).toBe(first);
  });

  it('keeps a held angle at theta0 though a step and a source offer required angles nearer', () => {
    const required: SnapSource = {
      id: 'req', roles: [], gestures: ['rotate'], collect: () => [],
      *angles() { yield { angle: 40 * DEG_TO_RAD, required: true }; },
    };
    const s = session({ theta0: 0, constrain: { step: 45 * DEG_TO_RAD } }, [required]);
    expect(s.angle(40 * DEG_TO_RAD, { ...SHIFT, hold: true }).theta).toBeCloseTo(0, 9);
    expect(s.angle(40 * DEG_TO_RAD, { ...FREE, hold: true }).theta).toBeCloseTo(0, 9);
  });

  it('throws on a step that is zero, as a point gesture does', () => {
    expect(() => session({ constrain: { step: 0 } }, []).angle(0.3, SHIFT)).toThrow(RangeError);
  });

  it('steps by a negative step as by its size', () => {
    expect(session({ constrain: { step: -0.7 } }, []).angle(6.4, SHIFT).theta).toBeCloseTo(6.3, 9);
  });

  it('keeps Shift\'s step over a source that requires another angle', () => {
    const required: SnapSource = {
      id: 'req', roles: [], gestures: ['rotate'], collect: () => [],
      *angles() { yield { angle: 20 * DEG_TO_RAD, required: true }; },
    };
    const s = session({ constrain: { step: 15 * DEG_TO_RAD } }, [required]);
    expect(s.angle(20 * DEG_TO_RAD, SHIFT).theta).toBeCloseTo(15 * DEG_TO_RAD, 9);
  });

  it('steps to the nearest multiple with the pivot at the press', () => {
    const s = session({ press: { x: 0, y: 0 }, constrain: { step: 15 * DEG_TO_RAD } }, []);
    expect(s.angle(16 * DEG_TO_RAD, SHIFT).theta).toBeCloseTo(15 * DEG_TO_RAD, 9);
    expect(s.angle(29 * DEG_TO_RAD, SHIFT).theta).toBeCloseTo(30 * DEG_TO_RAD, 9);
  });

  it('ranks required source angles by nearness with no press radius, and reaches nothing else', () => {
    const required = (...degs: number[]): SnapSource => ({
      id: 'req', roles: [], gestures: ['rotate'], collect: () => [],
      *angles() { for (const d of degs) yield { angle: d * DEG_TO_RAD, required: true }; },
    });
    const s = session({ press: { x: 0, y: 0 } }, [required(0, 30)]);
    expect(s.angle(25 * DEG_TO_RAD, FREE).theta).toBeCloseTo(30 * DEG_TO_RAD, 9);
    expect(session({ press: { x: 0, y: 0 } }, [at(25 * DEG_TO_RAD)]).angle(25.001 * DEG_TO_RAD, FREE).theta)
      .toBeCloseTo(25.001 * DEG_TO_RAD, 9);
  });
});

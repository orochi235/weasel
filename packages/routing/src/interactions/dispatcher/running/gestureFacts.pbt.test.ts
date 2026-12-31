/**
 * Tests of what the dispatcher remembers between a gesture's events: a drag's origin and trail, one taken over
 * mid-gesture included, and the turn a multitouch gesture's fingers make, which reads the same whichever way round its angles are measured from and skips an angle that is no number.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally } from '../../../pbt.fixture';
import { beginFacts, sampleMove, measureFingers } from './gestureFacts';
import type { InputEvent } from '../routes/matcher';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
const coord = fc.integer({ min: -1e6, max: 1e6 });
const angle = fc.integer({ min: -179, max: 180 });

const down = (x: number, y: number): InputEvent => ({ kind: 'pointerdown', x, y, clientX: x + 5, clientY: y - 5, ...MODS });
const touch = (a: number | undefined): InputEvent & { kind: 'multitouch' } =>
  ({ kind: 'multitouch', fingers: 2, ...(a !== undefined ? { angle: a } : {}), ...MODS });
const move = (x: number, y: number): InputEvent & { kind: 'pointermove' } => ({ kind: 'pointermove', x, y, ...MODS });

describe('gesture facts', () => {
  const point = fc.record({ x: coord, y: coord });

  it("keep a drag's press as its origin and every move on its trail, after the one it was handed", async () => {
    await fc.assert(fc.property(point, fc.option(fc.array(point, { maxLength: 4 }), { nil: undefined }), fc.array(point, { maxLength: 40 }), (press, taken, moves) => {
      const kept = taken && [...taken];
      const facts = beginFacts(down(press.x, press.y), undefined, taken);
      for (const p of moves) sampleMove(facts, move(p.x, p.y));
      expect(facts.origin).toMatchObject(press);
      expect(facts.points).toEqual([...(kept ?? [press]), ...moves]);
      expect(taken).toEqual(kept);
    }), runs(300));
  });

  const turnOf = (angles: readonly (number | undefined)[]): number | undefined => {
    const facts = beginFacts(touch(angles[0]));
    for (const a of angles.slice(1)) measureFingers(facts, touch(a));
    return facts.rotation;
  };
  const angles = fc.array(angle, { minLength: 1, maxLength: 40 });

  it('turns the same with every angle offset alike, or any one of them by whole turns', async () => {
    await fc.assert(fc.property(angles, fc.integer({ min: -1e6, max: 1e6 }), fc.array(fc.integer({ min: -50, max: 50 })), (as, c, turns) => {
      const total = turnOf(as)!;
      expect(Math.abs(total)).toBeLessThanOrEqual(180 * (as.length - 1));
      expect(turnOf(as.map((a) => a + c))).toBe(total);
      expect(turnOf(as.map((a, i) => a + 360 * (turns[i] ?? 0)))).toBe(total);
    }), runs(500));
  });

  it('skips an angle that is not a finite number, as if it never came', async () => {
    const t = tally();
    const bad = fc.constantFrom(NaN, Infinity, -Infinity);
    await fc.assert(fc.property(angles, fc.array(fc.tuple(fc.nat(40), bad), { minLength: 1, maxLength: 3 }), (as, spliced) => {
      const withBad: number[] = [...as];
      for (const [at, v] of spliced) withBad.splice(Math.min(at, withBad.length), 0, v);
      if (!Number.isFinite(withBad[0])) t.hit('opens on a bad angle');
      const total = turnOf(withBad);
      expect(Number.isFinite(total), String(total)).toBe(true);
      expect(total).toBe(turnOf(withBad.filter(Number.isFinite)) ?? 0);
    }), runs(500));
    t.expectHit('opens on a bad angle');
  });
});

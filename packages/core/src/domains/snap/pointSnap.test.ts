import { describe, expect, it } from 'vitest';
import type { SnapBegin, SnapDep } from 'interactions/actions/depTypes/snapDep';
import { createBareSnapSession } from './session2d';
import { pointSnap } from './pointSnap';
import { createSnapOutcomeStore } from './outcomeStore';
import { sceneOfPaths, sessionDep } from './testing/sessionDep';
import type { SnapSource } from './types';

describe('pointSnap', () => {
  it("trails the cursor in one session per view, each naming the pointer's view", () => {
    const begun: SnapBegin[] = [];
    let open = 0;
    const dep: SnapDep = {
      begin: (req) => {
        begun.push(req);
        open++;
        const session = createBareSnapSession(req);
        return { ...session, end: () => { open--; session.end(); } };
      },
    };
    const snaps = pointSnap();
    snaps.trail(dep, { x: 0, y: 0 }, null);
    snaps.trail(dep, { x: 1, y: 0 }, null);
    snaps.trail(dep, { x: 2, y: 0 }, 'inset');
    snaps.trail(dep, { x: 3, y: 0 }, null);
    expect(begun.map((req) => req.viewId)).toEqual([null, 'inset', null]);
    expect(open).toBe(1);
    snaps.stop();
    expect(open).toBe(0);
  });

  it('leaves a live trail\'s marks and hold in place when a point is placed meanwhile', () => {
    const MARK = { kind: 'point' as const, at: { x: 10, y: 10 }, glyph: 'anchor' };
    const dot: SnapSource = {
      id: 'dot', roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) yield { probe: p.id, locus: { at: { x: 10, y: 10 }, dirs: [] }, mark: MARK };
      },
    };
    const store = createSnapOutcomeStore();
    const dep = sessionDep(sceneOfPaths([]), [dot], 1, store);
    const snaps = pointSnap();
    snaps.trail(dep, { x: 11, y: 11 }, null);
    expect([store.get(), store.held()]).toEqual([[MARK], true]);
    snaps.place(dep, { x: 80, y: 80 }, { suspend: false, constrain: false });
    expect([store.get(), store.held()]).toEqual([[MARK], true]);
    snaps.stop();
    expect([store.get(), store.held()]).toEqual([[], false]);
  });
});

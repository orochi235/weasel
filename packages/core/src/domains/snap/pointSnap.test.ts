import { describe, expect, it } from 'vitest';
import type { SnapBegin, SnapDep } from 'interactions/actions/snapDep';
import { createBareSnapSession } from './session2d';
import { pointSnap } from './pointSnap';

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
});

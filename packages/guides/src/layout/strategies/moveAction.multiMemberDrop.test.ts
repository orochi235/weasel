import { describe, it, expect } from 'vitest';
import type { InvocationCtx } from '@weasel-js/routing';
import { moveAction } from '@weasel-js/editing';
import { rowSlots } from './arrangements';
import { slots } from './slots';
import { type P, type StubScene, makeScene, makeCtx } from './testing/moveLayoutStubs';

const box = (cx: number, cy: number): P => ({ x: cx - 10, y: cy - 10, width: 20, height: 20 });

/** Where the committed batch leaves each id's center along x: its last transform's `to`. */
function landedX(scene: StubScene): Map<string, number> {
  const out = new Map<string, number>();
  for (const op of scene.appliedBatches[0]!.ops) {
    if (op.name !== 'transform' || !op.args?.to || !op.args.id) continue;
    out.set(op.args.id, op.args.to.x + op.args.to.width / 2);
  }
  return out;
}

function drop(scene: StubScene, layouts: Record<string, unknown>, drag: NonNullable<InvocationCtx['drag']>): void {
  const invoker = moveAction.invoker;
  if (!invoker || invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(makeCtx(scene, ['A', 'B'], undefined, layouts));
  handle.onMove!(makeCtx(scene, ['A', 'B'], drag, layouts) as InvocationCtx);
  handle.onEnd!(makeCtx(scene, ['A', 'B'], drag, layouts) as InvocationCtx, 'commit');
}

describe('a multi-member drop into a row of slots lands the members together', () => {
  it('dragging the first two of four two slots right lands C, D, A, B', () => {
    // R's four slots center at 50, 150, 250, 350.
    const scene = makeScene(
      { R: { x: 0, y: 0, width: 400, height: 100 }, A: box(50, 50), B: box(150, 50), C: box(250, 50), D: box(350, 50) },
      { R: null, A: 'R', B: 'R', C: 'R', D: 'R' },
      { R: ['A', 'B', 'C', 'D'] },
      ['R'],
    );
    const layouts = { R: slots<P>({ arrangement: rowSlots() }) };
    // A and B span 40–160, centered at 100; two slots right is +200.
    drop(scene, layouts, { start: { x: 100, y: 50 }, current: { x: 300, y: 50 }, delta: { x: 200, y: 0 } });

    expect(scene.appliedBatches).toHaveLength(1);
    const x = landedX(scene);
    expect([x.get('C'), x.get('D'), x.get('A'), x.get('B')]).toEqual([50, 150, 250, 350]);
  });

  it('a pair dragged in from another container is counted whole: four slots, C, D, A, B', () => {
    // R holds C and D in two slots (100, 300); S, below it, holds A and B.
    const scene = makeScene(
      {
        R: { x: 0, y: 0, width: 400, height: 100 },
        C: box(100, 50),
        D: box(300, 50),
        S: { x: 0, y: 200, width: 400, height: 100 },
        A: box(100, 50),
        B: box(300, 50),
      },
      { R: null, C: 'R', D: 'R', S: null, A: 'S', B: 'S' },
      { R: ['C', 'D'], S: ['A', 'B'] },
      ['R', 'S'],
    );
    const row = slots<P>({ arrangement: rowSlots() });
    const layouts = { R: row, S: row };
    // A and B span 90–310 at y 250 in world, centered at (200, 250). Moving
    // by (150, −200) puts A's center on R's third slot of four, at 250.
    drop(scene, layouts, { start: { x: 200, y: 250 }, current: { x: 350, y: 50 }, delta: { x: 150, y: -200 } });

    expect(scene.appliedBatches).toHaveLength(1);
    const ops = scene.appliedBatches[0]!.ops;
    expect(ops.filter((o) => o.name === 'reparent').map((o) => [o.args?.id, o.args?.toParentId])).toEqual([
      ['A', 'R'],
      ['B', 'R'],
    ]);
    const x = landedX(scene);
    expect([x.get('C'), x.get('D'), x.get('A'), x.get('B')]).toEqual([50, 150, 250, 350]);
  });
});

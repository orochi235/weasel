import { describe, expect, it } from 'vitest';
import { linear } from '@weasel-js/geom';
import { createHostedAnimator } from './createHostedAnimator';
import { createTargetTable, type ShownArray, type TargetTable } from './targetTable';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, at: (t: number): void => { now = t; h.tick(t); } };
}

/** Every row's `shown` against what its target reads, as the table's array rounds it. */
function agrees(table: TargetTable<ShownArray>, rounding: (x: number) => number, step: string): void {
  for (let row = 0; row < table.size; row++) {
    const read = table.target(row).read().map(rounding);
    const shown = Array.from(table.shown.subarray(row * table.axes, (row + 1) * table.axes));
    for (let k = 0; k < read.length; k++) {
      expect(shown[k], `${step}: row ${row}, axis ${k}`).toBeCloseTo(read[k]!, 4);
    }
  }
}

describe.each([
  ['Float64', () => createTargetTable({ axes: 2 }) as TargetTable<ShownArray>, (x: number) => x],
  ['Float32', () => createTargetTable({ axes: 2, shown: Float32Array }) as TargetTable<ShownArray>, Math.fround],
])('a %s target table moved by two animators', (_, make, rounding) => {
  it("leaves each animator's held rows as its own frame shows them", () => {
    const a = hosted();
    const b = hosted();
    const table = make();
    for (let r = 0; r < 4; r++) table.add([r * 10, r * 10]);
    // A: row 0 held at half weight under a tween from away from its committed value, and row 2 coasting.
    a.animator.hold({ target: table.target(0), value: [100, 100], weight: 0.5 });
    a.animator.tween({ target: table.target(0), from: [-20, -20], to: [30, 30], ms: 200, easing: linear });
    a.animator.decay({ target: table.target(2), velocity: [400, -300], friction: 0.5 });
    // B: row 1 held at half weight under a tween, and row 3 held by its own holdRows.
    let asked = 0;
    b.animator.hold({
      target: table.target(1),
      value: () => { asked += 1; return [50 + asked, 50]; },
      weight: 0.5,
    });
    const bTween = b.animator.tween({ target: table.target(1), from: [0, 0], to: [40, 40], ms: 300, easing: linear });
    const bRows = b.animator.holdRows({ table, rows: [3] });
    const aRows = a.animator.holdRows({ table, rows: [2] });
    agrees(table, rounding, 'start');
    for (let i = 1; i <= 8; i++) {
      const t = i * 20;
      const before = asked;
      a.at(t);
      expect(asked).toBe(before);
      agrees(table, rounding, `A at ${t}`);
      b.at(t + 5);
      expect(asked).toBeGreaterThan(before);
      agrees(table, rounding, `B at ${t + 5}`);
      bRows.values.set([90 + i, 90 - i], 6);
      bRows.touch();
      agrees(table, rounding, `B touch ${i}`);
      aRows.weights[2] = 0.5;
      aRows.touch();
      agrees(table, rounding, `A touch ${i}`);
      // Canceled under its hold, B's tween leaves what it showed beside the hold.
      if (i === 4) {
        bTween.cancel();
        agrees(table, rounding, 'B cancel');
      }
    }
  });
});

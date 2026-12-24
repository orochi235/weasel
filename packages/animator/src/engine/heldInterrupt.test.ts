import { describe, expect, it } from 'vitest';
import { createHostedAnimator } from '../createHostedAnimator';
import { createTarget } from '../target';
import { createTargetTable } from '../targetTable';

function hosted() {
  let now = 0;
  const h = createHostedAnimator({ now: () => now, requestFrame: () => {} });
  return { animator: h.animator, tick: (t: number) => { now = t; h.tick(t); } };
}

const plain = () => {
  let value = 0;
  return createTarget({ get: () => value, set: (v: number) => { value = v; } });
};
const row = () => {
  const table = createTargetTable({ axes: 1 });
  table.add([0]);
  return table.target(0);
};
const at = (v: unknown): number => (Array.isArray(v) ? v[0] : v) as number;

/** What the target shows each frame, held at 70 by `weight` as a spring to 100 runs, interrupted at 32 ms where asked. */
function frames(make: typeof plain | typeof row, weight: number, interrupted: boolean, first: 'spring' | 'tween' = 'spring'): number[] {
  const { animator, tick } = hosted();
  const target = make() as never;
  const v = (x: number) => (make === row ? [x] : x) as never;
  const spring = () => animator.spring({ target, to: v(100), cancelKey: 'k' });
  animator.hold({ target, value: v(70), weight });
  tick(0);
  if (first === 'spring') spring();
  else animator.tween({ target, to: v(100), ms: 300, cancelKey: 'k' });
  tick(16);
  tick(32);
  if (interrupted) spring();
  const seen: number[] = [];
  for (let t = 48; t < 500; t += 16) {
    tick(t);
    seen.push(at((target as { read(): unknown }).read()));
  }
  return seen;
}

describe.each([['a plain target', plain], ['a table row', row]] as const)('a spring that interrupts under its key on %s with a hold', (_name, make) => {
  it.each(['spring', 'tween'] as const)('leaves a full hold standing still, after a %s', (first) => {
    for (const x of frames(make, 1, true, first)) expect(x).toBeCloseTo(70, 6);
  });

  it('runs on at the speed that showed through a partial hold', () => {
    const whole = frames(make, 0.5, false);
    frames(make, 0.5, true).forEach((x, i) => expect(x).toBeCloseTo(whole[i]!, 6));
  });
});

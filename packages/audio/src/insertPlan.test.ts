import { describe, expect, it } from 'vitest';
import { nextStep } from './insertPlan';
import type { Slot } from './insertSlot';

const slot = (name: string, moved = 0): Slot => ({ name, removed: false, moved }) as unknown as Slot;
const nameOf = (s: Slot): string => (s as unknown as { name: string }).name;

/** Every step `nextStep` takes from `live` to `order`, applied as the route applies them. */
function plan(order: Slot[], start: Slot[]): string[] {
  const live = [...start];
  const steps: string[] = [];
  for (let step = nextStep(order, live); step; step = nextStep(order, live)) {
    if (step.kind === 'out') live.splice(live.indexOf(step.slot), 1);
    else live.splice(step.at, 0, step.slot);
    steps.push(`${step.kind} ${nameOf(step.slot)}`);
  }
  expect(live).toEqual(order);
  return steps;
}

describe('nextStep', () => {
  const [a, b, c] = [slot('A'), slot('B'), slot('C')];

  it('takes only the moved slot out when it moves later, leaving the slots it passes sounding', () => {
    expect(plan([b, c, a], [a, b, c])).toEqual(['out A', 'in A']);
  });

  it('takes only the moved slot out when it moves earlier', () => {
    expect(plan([c, a, b], [a, b, c])).toEqual(['out C', 'in C']);
  });

  it('takes out the slot that was moved one place later, not the neighbor it passes', () => {
    const [x, y] = [slot('A', 1), slot('B')];
    expect(plan([y, x], [x, y])).toEqual(['out A', 'in A']);
  });

  it('takes out the slot that was moved one place earlier, not the neighbor it passes', () => {
    const [x, y] = [slot('A'), slot('B', 1)];
    expect(plan([y, x], [x, y])).toEqual(['out B', 'in B']);
  });

  it('takes out two moved slots rather than one slot nobody moved', () => {
    const [x, y, z] = [slot('A', 1), slot('B', 2), slot('C')];
    expect(plan([z, x, y], [x, y, z])).toEqual(['out B', 'out A', 'in A', 'in B']);
  });

  it('takes out the most recently moved of two independent moves first, wherever it sits', () => {
    // A moved after B, then C after D: the plan keeps B, D and E, and C leaves before A.
    const [x, y, z, w, v] = [slot('A', 1), slot('B'), slot('C', 2), slot('D'), slot('E')];
    expect(plan([y, x, w, z, v], [x, y, z, w, v]).slice(0, 2)).toEqual(['out C', 'out A']);
  });

  it('keeps every unmoved slot of a longer chain on an adjacent swap', () => {
    const [w, x, y, z] = [slot('A'), slot('B', 1), slot('C'), slot('D')];
    expect(plan([w, y, x, z], [w, x, y, z])).toEqual(['out B', 'in B']);
  });

  it('among moved slots, takes out the most recently moved', () => {
    const [x, y] = [slot('A', 2), slot('B', 1)];
    expect(plan([y, x], [x, y])).toEqual(['out A', 'in A']);
  });

  it('plans nothing for a long chain already in order, moved stamps and all', () => {
    const chain = Array.from({ length: 256 }, (_, i) => slot(`S${i}`, i % 3 === 0 ? i + 1 : 0));
    expect(nextStep(chain, chain)).toBeNull();
    expect(plan(chain, chain.slice(0, 200))).toHaveLength(56);
  });
});

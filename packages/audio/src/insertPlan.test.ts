import { describe, expect, it } from 'vitest';
import { nextStep } from './insertPlan';
import type { Slot } from './insertSlot';

const slot = (name: string): Slot => ({ name, removed: false }) as unknown as Slot;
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
});

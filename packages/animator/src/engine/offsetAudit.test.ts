import { expect, it, vi } from 'vitest';
import { createTarget } from '../target';
import { clocked } from '../pbt.fixture';

function box<T>(value: T, write = (v: T) => v, ) {
  return createTarget({ get: () => value, set: (v) => { value = write(v); } });
}

it('reports the stored tween destination on the final tick', () => {
  const h = clocked();
  const onTick = vi.fn();
  h.animator.tween({ target: box(0, Math.round), to: 10.4, ms: 100, onTick });
  h.at(100);
  expect(onTick).toHaveBeenLastCalledWith(10);
});

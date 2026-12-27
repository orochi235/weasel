import { afterEach, expect, it, vi } from 'vitest';
import { attachFrameCell } from './frameCell';
import type { LensSourceRequest } from './lensSource';

const request: LensSourceRequest<null> = {
  lensId: 'a',
  reticle: { x: 0, y: 0 },
  factor: 2,
  size: { width: 40, height: 40 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
};

afterEach(() => vi.restoreAllMocks());

it('keeps painting a continuous cell after a paint throws', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
  const frames: (() => void)[] = [];
  let failing = true;
  const paint = vi.fn((): undefined => {
    if (failing) throw new Error('resource unavailable');
  });
  attachFrameCell(
    document.createElement('div'),
    request,
    (r) => frames.push(r),
    paint,
    () => true,
  );
  expect(() => frames.shift()?.()).toThrow('resource unavailable');
  failing = false;
  frames.shift()?.();
  expect(paint).toHaveBeenCalledTimes(2);
});

it('replaces the previous canvas in the same slot', () => {
  const slot = document.createElement('div');
  const first = attachFrameCell(
    slot,
    request,
    () => {},
    () => {},
    () => true,
  );
  const second = attachFrameCell(
    slot,
    request,
    () => {},
    () => {},
    () => true,
  );
  expect(slot.children).toHaveLength(1);
  first.detach();
  expect(slot.children).toHaveLength(1);
  second.detach();
  expect(slot.children).toHaveLength(0);
});

it('keeps only one pending frame across updates with a queueing scheduler', () => {
  const frames: (() => void)[] = [];
  const cell = attachFrameCell(
    document.createElement('div'),
    request,
    (r) => frames.push(r),
    () => {},
    () => true,
  );
  cell.update(request);
  cell.update(request);
  expect(frames).toHaveLength(1);
});

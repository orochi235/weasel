import { afterEach, expect, it, vi } from 'vitest';
import { DeferredCloses } from './deferredCloses';

const bitmap = () => ({ close() {} }) as unknown as ImageBitmap;

afterEach(() => { vi.unstubAllGlobals(); });

it('takes what was added before a point, each bitmap at the last it was added at', () => {
  const closes = new DeferredCloses();
  const [a, b, c] = [bitmap(), bitmap(), bitmap()];
  closes.add(a, 1);
  closes.add(b, 1);
  closes.add(c, 2);
  closes.add(a, 3);
  expect(closes.take(2)).toEqual([b]);
  expect(closes.take()).toEqual([c, a]);
  expect(closes.size).toBe(0);
});

it('stays bounded while nothing is taken and its bitmaps are collected', () => {
  vi.stubGlobal('WeakRef', class { deref(): undefined { return undefined; } });
  const closes = new DeferredCloses();
  let most = 0;
  for (let i = 0; i < 1000; i++) {
    closes.add(bitmap(), 1);
    most = Math.max(most, closes.size);
  }
  expect(most).toBeLessThan(64);
});

it('collects dead tickets after a large hold drains', () => {
  const closes = new DeferredCloses();
  for (const live of Array.from({ length: 256 }, bitmap)) closes.add(live);
  expect(closes.take()).toHaveLength(256);
  vi.stubGlobal('WeakRef', class { deref(): undefined { return undefined; } });
  for (let i = 0; i < 64; i++) closes.add(bitmap());
  expect(closes.size).toBe(0);
});

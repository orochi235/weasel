import { describe, expect, it, vi } from 'vitest';
import type { LensSource } from '../sources/lensSource';
import { createLensRegions } from './lensRegions';

const live = { kind: 'live' } as LensSource<null>;

describe('createLensRegions', () => {
  it('finds the nearest registered element walking up, and forgets it once undeclared', () => {
    const regions = createLensRegions<null>();
    const outer = document.createElement('div');
    const inner = document.createElement('span');
    outer.append(inner);
    const off = regions.register(outer, { live });
    expect(regions.regionOf(inner)).toEqual({ element: outer, sources: { live } });
    expect(regions.regionOf(outer)?.element).toBe(outer);
    expect(regions.all()).toHaveLength(1);
    off();
    expect(regions.regionOf(inner)).toBeNull();
    expect(regions.regionOf(null)).toBeNull();
  });

  it('resolves nested regions to the innermost', () => {
    const regions = createLensRegions<null>();
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    const leaf = document.createElement('i');
    outer.append(inner);
    inner.append(leaf);
    regions.register(outer, {});
    regions.register(inner, { live });
    expect(regions.regionOf(leaf)?.element).toBe(inner);
  });

  it('tells subscribers of each change, and an old undeclaring leaves a newer declaration alone', () => {
    const regions = createLensRegions<null>();
    const fn = vi.fn();
    regions.subscribe(fn);
    const el = document.createElement('div');
    const first = regions.register(el, {});
    regions.register(el, { live });
    expect(fn).toHaveBeenCalledTimes(2);
    first();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(regions.regionOf(el)?.sources).toEqual({ live });
  });

  it('an old undeclaring leaves a newer declaration of the same element and sources alone', () => {
    const regions = createLensRegions<null>();
    const el = document.createElement('div');
    const shared = { live };
    const first = regions.register(el, shared);
    const second = regions.register(el, shared);
    first();
    expect(regions.regionOf(el)?.sources).toBe(shared);
    second();
    expect(regions.regionOf(el)).toBeNull();
  });

  it('walks out of a shadow root to the regions around its host', () => {
    const regions = createLensRegions<null>();
    const outer = document.createElement('div');
    const host = document.createElement('div');
    outer.append(host);
    const leaf = document.createElement('i');
    host.attachShadow({ mode: 'open' }).append(leaf);
    regions.register(outer, { live });
    expect(regions.regionOf(leaf)?.element).toBe(outer);
  });
});

it('restores a covered declaration when the override leaves', () => {
  const regions = createLensRegions<null>();
  const el = document.createElement('div');
  regions.register(el, { live });
  const off = regions.register(el, {});
  off();
  expect(regions.all()).toEqual([{ element: el, sources: { live } }]);
});

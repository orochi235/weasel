import { describe, expect, it } from 'vitest';
import { isMarkStale, isStale, seenPosition, seenValues } from './staleness';

const KEYS = ['angle', 'shading', 'shade_style'] as const;
const CONFIG = { angle: 'iso', shading: 'outline', shade_style: 'flat3', render_px: 512 };

describe('seenValues', () => {
  it('snapshots only the declared keys', () => {
    // render_px is deliberately not declared: the mark is fractional, so
    // resolution does not move it.
    expect(seenValues(CONFIG, KEYS)).toEqual({
      angle: 'iso',
      shading: 'outline',
      shade_style: 'flat3',
    });
  });

  it('omits a declared key the config does not carry', () => {
    expect(seenValues({ angle: 'top' }, KEYS)).toEqual({ angle: 'top' });
  });

  it('is empty when nothing is declared', () => {
    expect(seenValues(CONFIG, [])).toEqual({});
  });
});

describe('isStale', () => {
  it('is not stale against the config it was taken from', () => {
    expect(isStale(seenValues(CONFIG, KEYS), CONFIG, KEYS)).toBe(false);
  });

  it('is stale when a declared key changed', () => {
    const seen = seenValues(CONFIG, KEYS);
    expect(isStale(seen, { ...CONFIG, angle: 'top' }, KEYS)).toBe(true);
  });

  it('ignores an undeclared key changing', () => {
    const seen = seenValues(CONFIG, KEYS);
    expect(isStale(seen, { ...CONFIG, render_px: 1024 }, KEYS)).toBe(false);
  });

  it('ignores a key the stored snapshot never had', () => {
    // A mark filed before the target declared a new dependency must not go
    // stale retroactively — nothing can know what that key was at the time.
    const old = { angle: 'iso' };
    expect(isStale(old, CONFIG, KEYS)).toBe(false);
  });

  it('is not stale with no snapshot at all', () => {
    expect(isStale(undefined, CONFIG, KEYS)).toBe(false);
  });

  it('reads a key nested under a group by its dotted path', () => {
    const config = { grid: { size: 8, snap: true } };
    const seen = seenValues(config, ['grid.size']);
    expect(seen).toEqual({ 'grid.size': 8 });
    expect(isStale(seen, { grid: { size: 8, snap: false } }, ['grid.size'])).toBe(false);
    expect(isStale(seen, { grid: { size: 16, snap: true } }, ['grid.size'])).toBe(true);
  });

  it('compares a key holding an object or a list by its contents, as it reads after a reload', () => {
    const config = { origin: { x: 1, y: 2 }, stops: [0, 0.5, 1] };
    const seen = structuredClone(seenValues(config, ['origin', 'stops']));
    expect(isStale(seen, config, ['origin', 'stops'])).toBe(false);
    expect(isStale(seen, { ...config, stops: [0, 1] }, ['origin', 'stops'])).toBe(true);
  });

  it('is never stale when the target declares no dependencies', () => {
    expect(isStale(seenValues(CONFIG, KEYS), { angle: 'top' }, [])).toBe(false);
  });
});

describe('a snapshot of position values', () => {
  it('does not change with the object the instrument mutates in place', () => {
    const route = [{ x: 1, y: 2 }];
    const target = { positionValues: { route } };
    const seen = seenPosition(target, {});
    route.push({ x: 3, y: 4 });
    expect(isMarkStale(seen, {}, target)).toBe(true);
  });

  it('does not change with a config object mutated in place', () => {
    const config = { view: { from: [0, 0] } };
    const seen = seenValues(config, ['view']);
    config.view.from[0] = 5;
    expect(isStale(seen, config, ['view'])).toBe(true);
  });

  it('treats a value supplied as undefined as one not supplied', () => {
    const seen = seenPosition({ positionValues: { from: 'a' } }, {});
    expect(isMarkStale(seen, {}, { positionValues: { from: undefined } })).toBe(false);
    expect(isMarkStale(seen, {}, { positionValues: {} })).toBe(false);
    expect(isMarkStale(seen, {}, { positionValues: { from: null } })).toBe(true);
  });
});

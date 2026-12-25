import { describe, expect, it } from 'vitest';
import { composeOutline } from './composeOutline';
import { BASES, type BadgeBase } from './bases';
import { fitMoved } from './useInsets';
import type { BadgeEffectSpec } from './effects';
import type { ShapeInsets } from './types';

const FITTED = (Object.keys(BASES) as BadgeBase[]).filter((key) => BASES[key].fitsContent);

/** The insets `Badge` fits around `content`, and the box they make. */
function settle(base: BadgeBase, content: { width: number; height: number }, effects: BadgeEffectSpec[], bloat: number, overrides: object = {}) {
  const mod = BASES[base];
  const params = { ...mod.defaults, ...overrides };
  const declared = (typeof mod.insets === 'function' ? mod.insets(params) : mod.insets) as ShapeInsets;
  const build = (w: number, h: number) => mod.build(params, w, h);
  const insets = fitMoved(build, content, declared, { effects, bloat });
  const box = { width: content.width + insets.left + insets.right, height: content.height + insets.top + insets.bottom };
  return { insets, box, sampler: build(box.width, box.height) };
}

/** How many CSS px the deepest point of the composed outline sits inside the content. */
function deepestInside(
  base: BadgeBase, content: { width: number; height: number }, effects: BadgeEffectSpec[], bloat = 0, overrides: object = {},
): number {
  const { insets, box, sampler } = settle(base, content, effects, bloat, overrides);
  const outline = composeOutline(sampler, effects, bloat, box, 0);
  let worst = 0;
  for (let i = 0; i < 4000; i++) {
    const p = outline.perimeterAt((i / 4000) * outline.totalCss);
    const x = (p.x / 100) * box.width - insets.left;
    const y = (p.y / 100) * box.height - insets.top;
    worst = Math.max(worst, Math.min(x, content.width - x, y, content.height - y));
  }
  return worst;
}

describe('a fitted base keeps its content inside the composed outline', () => {
  const EFFECTS: Record<string, BadgeEffectSpec[]> = {
    scallops: [{ type: 'scallops', params: { scallopRadius: 5, scallopSpacing: 12 } }],
    bites: [{ type: 'bites', params: { biteRadius: 4, biteSpacing: 12 } }],
    spikes: [{ type: 'spikes' }],
  };
  for (const base of FITTED) {
    for (const [name, effects] of Object.entries(EFFECTS)) {
      for (const w of [60, 170]) {
        it(`${base}, ${name}, content ${w} wide`, () => {
          expect(deepestInside(base, { width: w, height: 16 }, effects)).toBeLessThan(0.3);
        }, 20_000);
      }
    }
  }
});

describe('a fitted base under an outward bloat', () => {
  for (const base of FITTED) {
    it(`${base} keeps its content inside the outline`, () => {
      expect(deepestInside(base, { width: 170, height: 16 }, [], 3)).toBeLessThan(0.3);
    });
  }

  // Each point beside a quatrefoil's valley crosses it and lands inside the base, beyond the content.
  it('pads no further where the outline crosses a notch off the content', () => {
    for (const w of [60, 170]) {
      expect(settle('quatrefoil', { width: w, height: 16 }, [], 3).insets).toEqual(settle('quatrefoil', { width: w, height: 16 }, [], 0).insets);
    }
  });

  it('pads further where it crosses one onto the content', () => {
    const deep = { valleyR: 10 };
    expect(settle('quatrefoil', { width: 170, height: 16 }, [], 3, deep).insets.top).toBeGreaterThan(settle('quatrefoil', { width: 170, height: 16 }, [], 0, deep).insets.top);
  });
});

describe('a fitted base under an inward bloat', () => {
  // A square's rounded rect and a chamfer take their size from the box, so their inward reach is read at the real one.
  for (const base of ['rounded-rect', 'chamfered-rect'] as const) {
    for (const bloat of [-3, -5]) {
      it(`${base} keeps its content inside the outline at bloat ${bloat}`, () => {
        expect(deepestInside(base, { width: 60, height: 16 }, [], bloat)).toBeLessThan(0.3);
      });
    }
  }

  it("pads the content clear of a square's outline moved in by -3 though its own padding is 0", () => {
    const { insets } = settle('rounded-rect', { width: 60, height: 16 }, [], -3, { erosion: 0.16 });
    expect(insets.top).toBeGreaterThanOrEqual(3);
    expect(insets.bottom).toBeGreaterThanOrEqual(3);
  });
});

describe('every base fits its content inside an outline sized in CSS px', () => {
  const CASES: [BadgeBase, object, { width: number; height: number }][] = [
    ['chamfered-rect', { chamfer: 12 }, { width: 64, height: 24 }],
    ['rounded-rect', { erosion: 1 }, { width: 64, height: 24 }],
    ['rounded-rect', { erosion: 0, pinch: 1 }, { width: 40, height: 16 }],
    ['ribbon', { left: 'inward', taperWidth: 20 }, { width: 80, height: 20 }],
    ['powerline', { depth: 22, leftEdge: 'puzzle', rightEdge: 'concave-chevron' }, { width: 60, height: 60 }],
    ['polygon', { vertices: [[50, 0], [100, 100], [0, 100]] }, { width: 40, height: 16 }],
    ['polygon', { vertices: [[0, 0], [100, 0], [100, 100], [0, 100], [0, 60], [20, 50], [0, 40]] }, { width: 40, height: 16 }],
  ];
  for (const [base, overrides, content] of CASES) {
    it(`${base} ${JSON.stringify(overrides)}`, () => {
      expect(deepestInside(base, content, [], 0, overrides)).toBeLessThan(0.3);
    });
  }

  it('keeps the declared insets where the content already clears the outline', () => {
    const mod = BASES['rounded-rect'];
    const floor = { top: 0, right: 4, bottom: 0, left: 4 };
    expect(fitMoved((w, h) => mod.build(mod.defaults, w, h), { width: 60, height: 16 }, floor, { bloat: 0 })).toBe(floor);
  });

  it('falls back to the declared insets on a polygon that leaves out the center', () => {
    const mod = BASES.polygon;
    const params = { vertices: [[0, 0], [40, 0], [40, 40], [0, 40]] };
    const floor = { top: 0, right: 4, bottom: 0, left: 4 };
    expect(fitMoved((w, h) => mod.build(params, w, h), { width: 60, height: 16 }, floor, { bloat: 0 })).toBe(floor);
  });
});

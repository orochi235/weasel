import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import type { EffectModule } from '../bases/types';
import Aqua from './Aqua';
import Bevel from './Bevel';
import Bevel2 from './Bevel2';
import { bevelBands } from './bevelBands';
import Metal from './Metal';
import Rivets from './Rivets';
import Sunbeams from './Sunbeams';
import Woodgrain from './Woodgrain';

const square: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];

function draw(effect: EffectModule<object>, params: object, boxW = 200, boxH = 30): HTMLElement {
  const Component = effect.Component!;
  const { container } = render(
    <svg>
      <Component sampler={polygonSampler(square, boxW, boxH)} boxW={boxW} boxH={boxH} variant="solid" params={params} phase={0} />
    </svg>,
  );
  return container;
}

describe('a negative rivets radius', () => {
  it('reads as 0, drawing no rivet rather than an invalid one', () => {
    const drawn = draw(Rivets, { radius: -2 });
    expect(drawn.querySelectorAll('ellipse')).toHaveLength(0);
    expect(draw(Rivets, { radius: 0 }).querySelectorAll('ellipse')).toHaveLength(0);
  });
});

describe('a glassy effect color-mix percentage', () => {
  const cases: [string, EffectModule<object>, string][] = [
    ['aqua', Aqua, 'equatorTint'],
    ['aqua', Aqua, 'baseTint'],
    ['metal', Metal, 'topDarkness'],
    ['metal', Metal, 'baseDarkness'],
  ];
  for (const [name, effect, param] of cases) {
    it(`${name} throws a RangeError naming ${param} outside 0..100`, () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      for (const v of [-10, 120]) expect(() => draw(effect, { [param]: v })).toThrow(new RegExp(`${name}.*${param}`));
      vi.restoreAllMocks();
      for (const v of [0, 100]) expect(draw(effect, { [param]: v }).innerHTML).toContain(`${v}%`);
    });
  }
});

describe('a sunbeams angle near 90°', () => {
  const beams = (params: object) => [...draw(Sunbeams, { count: 40, width: 2, gap: 1, ...params }).querySelectorAll('polygon')]
    .map((p) => p.getAttribute('points')!.split(' ').map((xy) => xy.split(',').map(Number)));

  it('keeps every jittered beam leaning the way `angle` does', () => {
    for (const pts of beams({ angle: 85, irregularity: 1 })) expect(pts[0][0]).toBeGreaterThan(pts[3][0]);
    for (const pts of beams({ angle: -85, irregularity: 1 })) expect(pts[0][0]).toBeLessThan(pts[3][0]);
  });

  it('holds a beam short of horizontal, drawing it at 89°', () => {
    expect(beams({ angle: 90 })).toEqual(beams({ angle: 89 }));
    expect(beams({ angle: 135 })).toEqual(beams({ angle: 89 }));
  });
});

describe('bevel bands', () => {
  const outerOf = (d: string) => {
    const pts = d.match(/-?[\d.]+ -?[\d.]+/g)!;
    return pts.slice(0, pts.length / 2);
  };

  for (const [name, effect] of [['bevel', Bevel], ['bevel2', Bevel2]] as const) {
    it(`${name} meets each neighbor at one sample, painting no seam twice`, () => {
      const ds = [...draw(effect as EffectModule<object>, { lightFrom: name === 'bevel' ? 'tl' : 10 }).querySelectorAll('g path')]
        .map((p) => p.getAttribute('d')!);
      expect(ds.length).toBeGreaterThan(1);
      for (let i = 0; i < ds.length; i++) {
        const a = outerOf(ds[i]);
        const b = outerOf(ds[(i + 1) % ds.length]);
        expect(a.filter((pt) => b.includes(pt))).toEqual([a[a.length - 1]]);
        expect(b[0]).toBe(a[a.length - 1]);
      }
    });
  }

  it('bevel2 shades perpendicular faces equally at cardinal angles', () => {
    const paths = (lightFrom: number) => [...draw(Bevel2, { lightFrom }).querySelectorAll('g path')];
    const bands = (angle: number) => paths(angle).map((path) => path.outerHTML);
    expect(bands(360)).toEqual(bands(0));
    expect(bands(-360)).toEqual(bands(0));
    for (const angle of [0, 90, 180, 270]) {
      expect(paths(angle).filter((path) => path.getAttribute('class') === 'badge-bevel-medium-dark')).toHaveLength(2);
      expect(paths(angle).filter((path) => path.getAttribute('class') === 'badge-bevel-medium-light')).toHaveLength(0);
    }
  });

  it('bevel2 draws one band for neighboring buckets of the same shade', () => {
    const circle = Array.from({ length: 64 }, (_, i): [number, number] => [50 + 50 * Math.cos((i / 64) * 2 * Math.PI), 50 + 50 * Math.sin((i / 64) * 2 * Math.PI)]);
    const C = Bevel2.Component!;
    const { container } = render(
      <svg>
        <C sampler={polygonSampler(circle, 100, 100)} boxW={100} boxH={100} variant="solid" params={{ lightFrom: 10 }} phase={0} />
      </svg>,
    );
    const classes = [...container.querySelectorAll('g path')].map((p) => p.getAttribute('class'));
    expect(classes.length).toBeGreaterThan(1);
    for (let i = 0; i < classes.length; i++) expect(classes[i]).not.toBe(classes[(i + 1) % classes.length]);
  });

  it('closes a single band round the whole outline', () => {
    const [band] = bevelBands(polygonSampler(square, 200, 30), 200, 30, 6, () => 'all');
    const pts = band.d.match(/-?[\d.]+ -?[\d.]+/g)!;
    expect(pts.indexOf(pts[0], 1)).toBeGreaterThan(0);
  });
});

describe('woodgrain knots on an outline that reaches past the viewBox', () => {
  it('spread over the outline, as its grain lines do', () => {
    const tall: [number, number][] = [[-10, -40], [110, -40], [110, 140], [-10, 140]];
    const knots = (sampler?: ReturnType<typeof polygonSampler>) => {
      const C = Woodgrain.Component!;
      const { container } = render(
        <svg>
          <C sampler={sampler ?? polygonSampler(square, 200, 30)} boxW={200} boxH={30} variant="solid" params={{ lines: 0, knots: 3 }} phase={0} />
        </svg>,
      );
      return [...container.querySelectorAll('g > g > ellipse:first-child')].map((e) => [Number(e.getAttribute('cx')), Number(e.getAttribute('cy'))]);
    };
    const inBox = knots();
    const past = knots(polygonSampler(tall, 200, 30));
    expect(past).toHaveLength(3);
    past.forEach(([cx, cy], i) => {
      expect(cx - 50).toBeCloseTo((inBox[i][0] - 50) * 1.2);
      expect(cy - 50).toBeCloseTo((inBox[i][1] - 50) * 1.8);
    });
  });
});

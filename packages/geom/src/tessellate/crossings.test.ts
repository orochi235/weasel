import { describe, it, expect } from 'vitest';
import { nonzeroContours, resolveEvenOdd, type FlattenedContours } from './crossings';
import { anyContact, contourTolerances } from './evenOdd';

const contours = (...rings: number[][]): FlattenedContours => {
  const flat: FlattenedContours = { coords: [], contourStarts: [], anchorA: [], anchorB: [], anchorT: [] };
  for (const ring of rings) {
    flat.contourStarts.push(flat.coords.length / 2);
    flat.coords.push(...ring);
    for (let i = 0; i < ring.length / 2; i++) {
      flat.anchorA.push(0);
      flat.anchorB.push(0);
      flat.anchorT.push(0);
    }
  }
  return flat;
};

/** Area where `filled` holds of the winding number, sampled on a grid. */
const sampledArea = (flat: FlattenedContours, filled: (w: number) => boolean, size: number, n: number): number => {
  const { coords, contourStarts } = flat;
  let hits = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = ((i + 0.5) / n) * size, y = ((j + 0.5) / n) * size;
      let w = 0;
      contourStarts.forEach((start, c) => {
        const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : coords.length / 2;
        for (let k = start; k < end; k++) {
          const l = k + 1 < end ? k + 1 : start;
          const [px, py, qx, qy] = [coords[k * 2], coords[k * 2 + 1], coords[l * 2], coords[l * 2 + 1]];
          const side = (qx - px) * (y - py) - (x - px) * (qy - py);
          if (py <= y && qy > y && side > 0) w++;
          else if (qy <= y && py > y && side < 0) w--;
        }
      });
      if (filled(w)) hits++;
    }
  }
  return (hits / (n * n)) * size * size;
};

const signedArea = (flat: FlattenedContours): number => {
  const { coords, contourStarts } = flat;
  let sum = 0;
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : coords.length / 2;
    for (let k = start; k < end; k++) {
      const l = k + 1 < end ? k + 1 : start;
      sum += coords[k * 2] * coords[l * 2 + 1] - coords[l * 2] * coords[k * 2 + 1];
    }
  });
  return sum / 2;
};

describe('resolving crossings', () => {
  // Outlines with a spike (two edges doubling back at a hair's angle) and three
  // edges crossing nearly at one point: each leaves a sliver of the fill
  // narrower than any fixed probe distance off a boundary piece.
  const slivers = [
    contours([133, 42, 559, 843, 587, 50, 853, 897], [718, 703, 180, 39, 819, 466, 886, 554, 205, 871, 122, 130]),
    contours(
      [40, 9, 681, 430, 415, 68, 997, 860, 326, 520, 885, 570, 902, 187, 198, 17],
      [382, 104, 615, 635, 971, 713, 833, 418, 326, 792, 973, 196],
    ),
  ];

  it('closes every boundary loop around a sliver', () => {
    for (const flat of slivers) {
      const nonzero = nonzeroContours(flat).contours;
      expect(Math.abs(signedArea(nonzero))).toBeCloseTo(sampledArea(flat, (w) => w !== 0, 1000, 400), -3);
      const evenOdd = resolveEvenOdd(flat);
      expect(evenOdd).not.toBeNull();
      expect(Math.abs(signedArea(evenOdd!))).toBeCloseTo(sampledArea(flat, (w) => (w & 1) !== 0, 1000, 400), -3);
    }
  });
});

describe('the anchors of a cut', () => {
  /** The rings as contours with one anchor per vertex, numbered from 0. */
  const anchored = (...rings: number[][]): FlattenedContours => {
    const flat = contours(...rings);
    flat.anchorA = flat.anchorA.map((_, i) => i);
    flat.anchorB = flat.anchorA.map((_, i) => i);
    return flat;
  };
  /** Each vertex of `flat` at (x, y): its anchors and the vertex after it in its contour. */
  const leaving = (flat: FlattenedContours, x: number, y: number) => {
    const { coords, contourStarts } = flat;
    const out: { a: number; b: number; t: number; next: [number, number] }[] = [];
    contourStarts.forEach((start, c) => {
      const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : coords.length / 2;
      for (let i = start; i < end; i++) {
        if (coords[i * 2] !== x || coords[i * 2 + 1] !== y) continue;
        const j = i + 1 < end ? i + 1 : start;
        out.push({ a: flat.anchorA[i], b: flat.anchorB[i], t: flat.anchorT[i], next: [coords[j * 2], coords[j * 2 + 1]] });
      }
    });
    return out;
  };

  it('takes each crossing edge its own anchors where the boundary leaves along it', () => {
    const bowtie = resolveEvenOdd(anchored([0, 0, 10, 10, 10, 0, 0, 10]))!;
    const at = leaving(bowtie, 5, 5);
    expect(at).toHaveLength(2);
    for (const v of at) {
      const alongFirst = v.next[0] === v.next[1];
      expect([v.a, v.b]).toEqual(alongFirst ? [0, 1] : [2, 3]);
      expect(v.t).toBeCloseTo(0.5);
    }
  });

  it('interpolates a contact cut along the edge it cuts, not from the touching corner', () => {
    const union = nonzeroContours(anchored([0, 0, 10, 0, 10, 10, 0, 10], [10, 3, 20, 3, 20, 7, 10, 7])).contours;
    const onSide = [...leaving(union, 10, 3), ...leaving(union, 10, 7)].filter((v) => v.next[0] === 10);
    expect(onSide.length).toBeGreaterThan(0);
    for (const v of onSide) {
      expect([v.a, v.b]).toEqual([1, 2]);
      expect([0.3, 0.7].some((t) => Math.abs(v.t - t) < 1e-6)).toBe(true);
    }
  });
});

describe('the contact tolerance', () => {
  it('cuts a crossing just past it from an end, which no contact covers', () => {
    const [tol] = contourTolerances(contours([0, 0, 100, 100, -1, 1, 0, 0]));
    const gap = 1.6 * tol;
    const bowtie = contours([0, 0, 100, 100, -1, 1 + gap, gap, 0]);
    for (const resolved of [nonzeroContours(bowtie).contours, resolveEvenOdd(bowtie)!]) {
      const { coords } = resolved;
      const cut = coords.findIndex((x, i) => i % 2 === 0 && x > 0.45 * gap && x < 0.55 * gap && Math.abs(coords[i + 1] - x) < tol / 10);
      expect(cut).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps a thin rectangle far from the origin that touches nothing', () => {
    const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
    const dx = 1e6;
    const flat = contours(rect(dx, 0, dx + 100, 100), rect(dx + 100, 0, dx + 200, 100), rect(dx + 300, 0, dx + 310, 0.0005));
    const thin = (c: FlattenedContours) => signedArea({ ...c, coords: c.coords.map((v, i) => (i % 2 === 0 && v - dx < 250 ? 0 : v)) });
    for (const resolved of [nonzeroContours(flat).contours, resolveEvenOdd(flat)!]) {
      expect(Math.abs(thin(resolved))).toBeCloseTo(0.005, 6);
    }
  });
});

describe('contact between outlines', () => {
  const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];

  it('needs edges on one line to come within the tolerance', () => {
    const a = rect(0, 0, 10, 5), b = rect(10, 0, 20, 5);
    const [small, large] = contourTolerances(contours(a, b));
    expect(anyContact(contours(a, rect(10 + large + small / 2, 0, 20, 5)))).toBe(false);
    expect(anyContact(contours(a, rect(10 + large / 2, 0, 20, 5)))).toBe(true);
  });

  it.each([
    ['overlapping edges on one line', rect(4, 5, 20, 9)],
    ['a corner on an edge', [10, 2, 15, 0, 15, 4]],
    ['a crossing', rect(4, 2, 20, 3)],
  ])('is %s', (_name, other) => {
    expect(anyContact(contours(rect(0, 0, 10, 5), other))).toBe(true);
  });
});

describe('outlines that nearly meet', () => {
  it('keeps both lobes of a bow tie apart from a corner within the tolerance of an edge', () => {
    const square = [0, 0, 100, 0, 100, 100, 0, 100];
    const [tol] = contourTolerances(contours(square));
    const flat = contours(square, [20, -0.9 * tol, 10, -10, 30, -10], [200, 0, 210, 10, 210, 0, 200, 10]);
    // Square, triangle, and the bow tie's two lobes, all wound one way.
    expect(Math.abs(signedArea(nonzeroContours(flat).contours))).toBeCloseTo(10000 + 100 + 50, 4);
    expect(Math.abs(signedArea(resolveEvenOdd(flat)!))).toBeCloseTo(10000 + 100 + 50, 4);
  });

  it('resolves corners a tolerance off a grid as it does those on it', () => {
    let seed = 11;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let k = 0; k < 200; k++) {
      const fraction = random();
      const rings = Array.from({ length: 3 }, () => Array.from({ length: 12 }, () => Math.floor(random() * 5) * 20));
      const on = contours(...rings);
      const miss = Math.max(...contourTolerances(on)) * 10 ** (-1.5 * fraction);
      const off = contours(...rings.map((r) => r.map((v) => (random() < 0.4 ? v + (random() * 2 - 1) * miss : v))));
      const evenOdd = resolveEvenOdd(off);
      expect(evenOdd).not.toBeNull();
      expect(Math.abs(signedArea(evenOdd!))).toBeCloseTo(Math.abs(signedArea(resolveEvenOdd(on)!)), 3);
      expect(Math.abs(signedArea(nonzeroContours(off).contours))).toBeCloseTo(Math.abs(signedArea(nonzeroContours(on).contours)), 3);
    }
  });
});

describe('a thin contour beside a distant one', () => {
  const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
  /** The filled area of `flat`'s boundary left of x = 1000. */
  const near = (c: FlattenedContours) => Math.abs(signedArea({ ...c, coords: c.coords.map((v, i, all) => (all[i - (i % 2)] > 1000 ? 0 : v)) }));

  it.each([['nonzero'], ['evenodd']])('resolves as it does alone, %s', (rule) => {
    const boundary = (flat: FlattenedContours) => (rule === 'nonzero' ? nonzeroContours(flat).contours : resolveEvenOdd(flat)!);
    const thin = rect(0, 0, 10, 0.0005), over = rect(4, -1, 5, 1);
    const far = rect(1e6, 0, 1e6 + 10, 10);
    for (const nearby of [[thin], [thin, over]]) {
      const alone = near(boundary(contours(...nearby)));
      expect(alone).toBeGreaterThan(0.004);
      expect(near(boundary(contours(...nearby, far)))).toBeCloseTo(alone, 9);
    }
  });
});

describe('copies of one outline', () => {
  const ring = [0, 0, 10, 0, 10, 10, 0, 10];
  const back = [0, 0, 0, 10, 10, 10, 10, 0];
  // A corner of it overlapped, so the boundary has to be rebuilt whatever the copies come to.
  const corner = [8, 8, 14, 8, 14, 14, 8, 14];
  const area = (flat: FlattenedContours) => Math.abs(signedArea(flat));

  it.each([
    ['in one direction', [ring, ring, ring], 132, 128],
    ['in both, one left over', [back, ring, ring], 132, 128],
    ['in both, canceling out', [ring, back], 36, 36],
    ['twice over', [ring, ring], 132, 36],
  ])('fill by how often they wind, %s', (_name, copies, nonzero, evenOdd) => {
    const flat = contours(...copies, corner);
    expect(area(nonzeroContours(flat).contours)).toBeCloseTo(nonzero, 9);
    expect(area(resolveEvenOdd(flat)!)).toBeCloseTo(evenOdd, 9);
  });
});

describe('an outline among a thousand others', () => {
  it('resolves as it does alone', () => {
    let seed = 5;
    const random = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const apart = Array.from({ length: 300 }, (_v, i) => [2000 + i * 20, 0, 2010 + i * 20, 0, 2010 + i * 20, 10, 2000 + i * 20, 10]);
    for (let k = 0; k < 20; k++) {
      const outline = [0, 1].map(() => Array.from({ length: 16 }, () => Math.floor(random() * 1000)));
      const alone = nonzeroContours(contours(...outline)).contours;
      const among = nonzeroContours(contours(...outline, ...apart)).contours;
      expect(signedArea(among)).toBeCloseTo(signedArea(alone) + 300 * 100, 3);
    }
  });
});

describe('the even-odd work limit', () => {
  it('counts the cuts where outlines touch, not only where they cross', () => {
    // 1024 edges and no crossing, but each long side is cut at hundreds of others' corners.
    const overlapping = contours(...Array.from({ length: 256 }, (_, i) => [i, 0, i + 256, 0, i + 256, 10, i, 10]));
    expect(resolveEvenOdd(overlapping)).toBeNull();
  });
});
